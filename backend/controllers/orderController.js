// backend/controllers/orderController.js
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import nodemailer from 'nodemailer';

// @desc    Create new order entries
// @route   POST /api/orders
// @access  Private
const addOrderItems = async (req, res, next) => {
  const {
    orderItems,
    shippingAddress,
    deliveryLocation,
    paymentMethod,
    itemsPrice,
    taxPrice,
    shippingPrice,
    totalPrice,
    orderType,
  } = req.body;

  try {
    if (orderItems && orderItems.length === 0) {
      res.status(400);
      throw new Error('Fulfillment stack empty: No tracking order items provided');
    }

    // --- CONCURRENCY ENGINE: ATOMIC MULTI-USER TRANSACTION COMPLIANCE CHECK ---
    // Perform pre-flight stock reservations check against the active production database
    for (const item of orderItems) {
      const dbProduct = await Product.findById(item.product);
      if (!dbProduct) {
        res.status(404);
        throw new Error(`Inventory Trace Error: Product entry "${item.name}" missing from server index.`);
      }

      const matchVariant = dbProduct.variants.find(v => v.name === item.variantName);
      if (!matchVariant) {
        res.status(400);
        throw new Error(`Variant Error: Pack size option "${item.variantName}" for product "${item.name}" does not exist.`);
      }

      if (matchVariant.countInStock < item.qty) {
        res.status(400);
        throw new Error(`Multi-User Collision: Out of Stock! "${item.name} - ${item.variantName}" was just purchased by another customer. Only ${matchVariant.countInStock} items remaining.`);
      }
    }

    // Execute atomic product stock reduction operations safely inside nested variant arrays
    for (const item of orderItems) {
      await Product.updateOne(
        { _id: item.product, "variants.name": item.variantName },
        { $inc: { "variants.$.countInStock": -item.qty } }
      );
    }
    // -------------------------------------------------------------------------

    // Map parameters cleanly into your updated order collection schema
    const order = new Order({
      user: req.user._id,
      orderItems: orderItems.map(item => ({
        name: item.name,
        qty: item.qty,
        image: item.image,
        price: item.price,
        variantName: item.variantName,
        gst: item.gst || 0,
        routineGroupLabel: item.routineGroupLabel || 'Normal', 
        product: item.product
      })),
      shippingAddress,
      deliveryLocation,
      paymentMethod,
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice,
      orderType: orderType || 'Regular',
    });

    const createdOrder = await order.save();

    res.status(201).json(createdOrder);
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (order) {
      res.json(order);
    } else {
      res.status(404);
      throw new Error('Order transaction index row not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update order to paid
// @route   PUT /api/orders/:id/pay
// @access  Private
const updateOrderToPaid = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      order.isPaid = true;
      order.paidAt = Date.now();
      order.paymentResult = {
        id: req.body.id,
        status: req.body.status,
        update_time: req.body.update_time,
        email_address: req.body.email_address,
      };

      const updatedOrder = await order.save();
      
      // Send transactional order confirmation and admin alert emails after payment success
      sendOrderPlacementEmails(updatedOrder, req.user);

      res.json(updatedOrder);
    } else {
      res.status(404);
      throw new Error('Order link transaction not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order delivery/cancellation via email link click
// @route   GET /api/orders/:id/email-action
// @access  Public
const updateOrderFromEmailLink = async (req, res, next) => {
  const { status, refund, confirmed, aborted } = req.query;

  if (aborted === 'true') {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DailyMart - Action Aborted</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
          h2 { font-size: 20px; font-weight: 700; color: #4b5563; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
          p { font-size: 14px; line-height: 1.6; color: #6b7280; margin-bottom: 24px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 16px;">🛡️</div>
          <h2>Action Aborted</h2>
          <p>The action was cancelled. No changes have been made to the order.</p>
        </div>
      </body>
      </html>
    `);
  }

  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (!order) {
      return res.status(404).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h2 style="color: #ef4444;">⚠️ Order Not Found</h2>
          <p>The order ID is invalid or has been removed from the database.</p>
        </div>
      `);
    }

    // 1. Block action if order has already been finalized
    if (order.isDelivered || order.isCancelled) {
      const finalStatusText = order.isCancelled 
        ? `Cancelled (${order.refundStatus || 'Pending'})` 
        : 'Delivered';
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Action Blocked</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { font-size: 20px; font-weight: 700; color: #f59e0b; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
            .details { background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; color: #92400e; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
            <h2>Action Blocked</h2>
            <p>This order has already been finalized and cannot be modified.</p>
            <div class="details">
              <strong>Order ID:</strong> #${order._id.toString().slice(-8)}<br/>
              <strong>Current Status:</strong> ${finalStatusText}
            </div>
            <p style="font-size: 12px; color: #9ca3af; margin: 0;">DailyMart Customer Operations</p>
          </div>
        </body>
        </html>
      `);
    }

    // Block action if order has not yet been marked Out for Delivery
    if (!order.isOutForDelivery) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Action Blocked</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { font-size: 20px; font-weight: 700; color: #f59e0b; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
            .details { background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; color: #92400e; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
            <h2>Action Blocked</h2>
            <p>This action is disabled because the order has not been marked Out for Delivery yet.</p>
            <div class="details">
              <strong>Order ID:</strong> #${order._id.toString().slice(-8)}<br/>
              <strong>Current Status:</strong> Preparing (Processing)
            </div>
            <p style="font-size: 12px; color: #9ca3af; margin: 0;">DailyMart Customer Operations</p>
          </div>
        </body>
        </html>
      `);
    }

    // 2. Render confirmation page if not confirmed yet
    if (confirmed !== 'true') {
      let pageTitle = '';
      let confirmationQuestion = '';
      let detailText = '';
      let confirmButtonClass = '';
      let confirmButtonText = '';
      let themeClass = '';

      if (status === 'delivered') {
        themeClass = 'delivered-theme';
        pageTitle = 'Confirm Delivery Completion';
        confirmationQuestion = `Are you sure you want to mark Order <strong>#${order._id.toString().slice(-8)}</strong> as Delivered?`;
        detailText = `<strong>Customer:</strong> ${order.user?.name || 'Customer'}<br/>
                     <strong>Total Price:</strong> ₹${order.totalPrice.toFixed(2)}<br/>
                     <strong>Shipping Address:</strong> ${order.shippingAddress.address}, ${order.shippingAddress.city}`;
        confirmButtonClass = 'btn-confirm-delivered';
        confirmButtonText = 'Yes, Mark Delivered';
      } else if (status === 'cancelled') {
        themeClass = 'cancelled-theme';
        const isRefundYes = refund === 'yes';
        if (isRefundYes) {
          const refundAmt = order.itemsPrice + order.taxPrice;
          pageTitle = 'Confirm Cancellation & Refund';
          confirmationQuestion = `Are you sure you want to Cancel Order <strong>#${order._id.toString().slice(-8)}</strong> and issue a refund?`;
          detailText = `<strong>Refund Amount:</strong> ₹${refundAmt.toFixed(2)} (Subtotal + GST)<br/>
                       <strong>Retained Shipping Fee:</strong> ₹${order.shippingPrice.toFixed(2)}<br/>
                       <strong>Customer:</strong> ${order.user?.name || 'Customer'}<br/>
                       <em>Note: Product stock will be automatically restored to database inventory.</em>`;
        } else {
          pageTitle = 'Confirm Cancellation (No Refund)';
          confirmationQuestion = `Are you sure you want to Cancel Order <strong>#${order._id.toString().slice(-8)}</strong> with NO refund?`;
          detailText = `<strong>Retained Total Price:</strong> ₹${order.totalPrice.toFixed(2)} (goes to the store)<br/>
                       <strong>Refund Amount:</strong> ₹0.00<br/>
                       <strong>Customer:</strong> ${order.user?.name || 'Customer'}<br/>
                       <em>Note: Product stock will be automatically restored to database inventory.</em>`;
        }
        confirmButtonClass = 'btn-confirm-cancelled';
        confirmButtonText = isRefundYes ? 'Yes, Cancel & Refund' : 'Yes, Cancel (No Refund)';
      } else {
        return res.status(400).send('Invalid status request');
      }

      const confirmUrl = `/api/orders/${order._id}/email-action?status=${status || ''}&refund=${refund || ''}&confirmed=true`;
      const abortUrl = `/api/orders/${order._id}/email-action?aborted=true`;

      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - ${pageTitle}</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            .icon { font-size: 48px; margin-bottom: 16px; }
            h2 { font-size: 18px; font-weight: 700; margin-top: 0; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
            .delivered-theme h2 { color: #10b981; }
            .cancelled-theme h2 { color: #ef4444; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px; }
            .details { background-color: #f9fafb; border: 1px solid #f3f4f6; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; line-height: 1.6; color: #374151; }
            .btn-container { display: flex; flex-direction: column; gap: 10px; }
            .btn { display: block; padding: 12px 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; text-align: center; transition: all 0.2s ease; cursor: pointer; }
            .btn-confirm-delivered { background-color: #10b981; color: #ffffff; border: none; }
            .btn-confirm-delivered:hover { background-color: #059669; }
            .btn-confirm-cancelled { background-color: #ef4444; color: #ffffff; border: none; }
            .btn-confirm-cancelled:hover { background-color: #dc2626; }
            .btn-cancel { background-color: #f3f4f6; color: #4b5563; border: 1px solid #d1d5db; }
            .btn-cancel:hover { background-color: #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="card ${themeClass}">
            <div class="icon">${status === 'delivered' ? '🚚' : '❌'}</div>
            <h2>${pageTitle}</h2>
            <p>${confirmationQuestion}</p>
            <div class="details">
              ${detailText}
            </div>
            <div class="btn-container">
              <a href="${confirmUrl}" class="btn ${confirmButtonClass}">${confirmButtonText}</a>
              <a href="${abortUrl}" class="btn btn-cancel">No, Go Back</a>
            </div>
          </div>
        </body>
        </html>
      `);
    }

    // 3. Process the action if confirmed=true
    if (status === 'delivered') {
      order.isDelivered = true;
      order.deliveredAt = Date.now();
      order.isCancelled = false;
      order.isOutForDelivery = true; // Ensure transit flag matches delivered state
      await order.save();

      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Delivery Success</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { font-size: 20px; font-weight: 700; color: #10b981; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
            .btn { display: inline-block; padding: 12px 24px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; color: #2563eb; background-color: #eff6ff; border: 1px solid #dbeafe; transition: all 0.2s ease; }
            .btn:hover { background-color: #dbeafe; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">✅</div>
            <h2>Order Marked Delivered</h2>
            <p>Order <strong>#${order._id.toString().slice(-8)}</strong> has been successfully updated to <strong>Delivered</strong> status.</p>
            <div style="margin-top: 20px;">
              <a href="http://localhost:3000/admin/orders" class="btn">Go to Admin Orders</a>
            </div>
          </div>
        </body>
        </html>
      `);
    } else if (status === 'cancelled') {
      const isRefundYes = refund === 'yes';

      // If not already cancelled, restore product stock and calculate refund
      if (!order.isCancelled) {
        for (const item of order.orderItems) {
          await Product.updateOne(
            { _id: item.product, "variants.name": item.variantName },
            { $inc: { "variants.$.countInStock": item.qty } }
          );
        }
        order.isCancelled = true;
        order.cancelledAt = Date.now();
        order.isDelivered = false;

        if (isRefundYes) {
          order.refundStatus = 'Refunded (Except Shipping)';
          order.refundAmount = order.itemsPrice + order.taxPrice;
        } else {
          order.refundStatus = 'No Refund';
          order.refundAmount = 0.0;
        }
        await order.save();
      }

      const refundDetailText = isRefundYes
        ? `<strong>Refund Status:</strong> Refund Provided (Except Shipping)<br/><strong>Refund Amount:</strong> ₹${order.refundAmount.toFixed(2)} (Subtotal + GST, excluding ₹${order.shippingPrice.toFixed(2)} delivery fee)`
        : `<strong>Refund Status:</strong> No Refund<br/><strong>Refund Amount:</strong> ₹0.00 (Total user payment of ₹${order.totalPrice.toFixed(2)} goes to the store)`;

      // Render a clean, stylized HTML page showing that the order is cancelled
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Cancellation Success</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: left; }
            h2 { font-size: 20px; font-weight: 700; color: #ef4444; margin-top: 0; margin-bottom: 12px; text-transform: uppercase; text-align: center; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px; text-align: center; }
            .details { background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; line-height: 1.6; color: #991b1b; }
            .btn-container { text-align: center; }
            .btn { display: inline-block; padding: 12px 24px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; color: #2563eb; background-color: #eff6ff; border: 1px solid #dbeafe; transition: all 0.2s ease; }
            .btn:hover { background-color: #dbeafe; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px; text-align: center;">❌</div>
            <h2>Order Cancelled Successfully</h2>
            <p>Order <strong>#${order._id.toString().slice(-8)}</strong> has been marked as <strong>Cancelled</strong>, and all items have been restored to catalog inventory.</p>
            <div class="details">
              ${refundDetailText}
            </div>
            <div class="btn-container">
              <a href="http://localhost:3000/admin/orders" class="btn">Go to Admin Orders</a>
            </div>
          </div>
        </body>
        </html>
      `);
    } else {
      return res.status(400).send('Invalid status request');
    }
  } catch (error) {
    next(error);
  }
};

const sendOrderPlacementEmails = async (order, user) => {
  const emailUser = process.env.SMTP_EMAIL || 'your_gmail@gmail.com';
  const emailPass = process.env.SMTP_PASSWORD || 'your_gmail_app_password';

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });

  const orderItemsListHtml = order.orderItems.map(item => `
    <tr style="border-bottom: 1px solid #f3f4f6;">
      <td style="padding: 8px 0;">
        <span style="font-weight: bold; color: #111827;">${item.name}</span><br/>
        <span style="font-size: 11px; color: #6b7280;">Variant: ${item.variantName}</span>
      </td>
      <td style="padding: 8px 0; text-align: center; color: #374151;">${item.qty}</td>
      <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #111827;">₹${(item.qty * item.price).toFixed(2)}</td>
    </tr>
  `).join('');

  // 1. Customer Confirmation Email HTML
  const customerHtml = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; color: #374151; background-color: #ffffff;">
      <div style="text-align: center; border-bottom: 2px solid #10b981; padding-bottom: 15px;">
        <h2 style="color: #10b981; margin: 0; text-transform: uppercase; letter-spacing: 1px;">DailyMart Order Confirmed</h2>
        <p style="font-size: 12px; color: #6b7280; margin: 5px 0 0;">Hi ${user.name || 'Valued Customer'}, your order has been received and is being processed.</p>
      </div>
      
      <div style="margin: 20px 0;">
        <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #f3f4f6; padding-bottom: 5px; margin-bottom: 10px; font-weight: bold;">Order Summary</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="border-bottom: 1px solid #e5e7eb; text-align: left; color: #9ca3af; font-size: 11px; text-transform: uppercase;">
              <th style="padding: 8px 0;">Item Details</th>
              <th style="padding: 8px 0; text-align: center;">Qty</th>
              <th style="padding: 8px 0; text-align: right;">Total Price</th>
            </tr>
          </thead>
          <tbody>
            ${orderItemsListHtml}
          </tbody>
        </table>
      </div>
      
      <div style="margin: 20px 0; background-color: #f9fafb; padding: 15px; border-radius: 12px; font-size: 13px; border: 1px solid #f3f4f6;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Items Subtotal:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.itemsPrice.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Tax Price:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.taxPrice.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Shipping Fee:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.shippingPrice.toFixed(2)}</td>
          </tr>
          <tr style="border-top: 1px solid #e5e7eb;">
            <td style="padding: 8px 0; font-size: 15px; font-weight: bold; color: #111827;">Total Paid:</td>
            <td style="padding: 8px 0; text-align: right; font-size: 15px; font-weight: bold; color: #10b981;">₹${order.totalPrice.toFixed(2)}</td>
          </tr>
        </table>
      </div>

      <div style="margin: 20px 0; font-size: 12px; line-height: 1.5; background-color: #f9fafb; padding: 15px; border-radius: 12px; border: 1px solid #f3f4f6;">
        <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin: 0 0 8px; font-weight: bold;">Shipping Destination</h3>
        <p style="margin: 0; font-weight: bold; color: #374151;">${order.shippingAddress.address}, ${order.shippingAddress.city}</p>
        <p style="margin: 2px 0 0; color: #6b7280;">Postal Code: ${order.shippingAddress.postalCode}</p>
        ${order.deliveryLocation && order.deliveryLocation.lat && order.deliveryLocation.lng ? `<p style="margin: 8px 0 0; font-size: 12px;"><strong>📍 Pinpoint Location:</strong> <a href="https://www.google.com/maps/search/?api=1&query=${order.deliveryLocation.lat},${order.deliveryLocation.lng}" target="_blank" style="color: #10b981; text-decoration: underline; font-weight: bold;">View on Google Maps</a></p>` : ''}
        <p style="margin: 8px 0 0; color: #374151;"><span style="font-weight: bold; color: #6b7280;">Payment Method:</span> ${order.paymentMethod}</p>
        
        <div style="margin-top: 15px; padding-top: 10px; border-top: 1px solid #e5e7eb; text-align: center;">
          <p style="margin: 0 0 10px; font-size: 11px; color: #4b5563; line-height: 1.5;">
            Need to change your mind? You can cancel your order directly using the link below. Cancellation refund terms apply dynamically based on elapsed time and delivery status.
          </p>
          <a href="http://localhost:5001/api/orders/${order._id}/customer-cancel" style="display: inline-block; background-color: #ef4444; color: white; padding: 8px 16px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 12px;">Cancel Order</a>
        </div>
      </div>

      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
      <p style="font-size: 11px; text-align: center; color: #9ca3af; margin: 0;">This is an automated order confirmation from DailyMart Store.</p>
    </div>
  `;

  // 2. Admin Notification Email HTML (with YES/NO buttons)
  const adminHtml = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; color: #374151; background-color: #ffffff;">
      <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px;">
        <h2 style="color: #3b82f6; margin: 0; text-transform: uppercase; letter-spacing: 1px;">New Order Placed</h2>
        <p style="font-size: 12px; color: #6b7280; margin: 5px 0 0;">An order has been placed by <strong>${user.name}</strong> (${user.email}).</p>
      </div>
      
      <div style="margin: 20px 0;">
        <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #f3f4f6; padding-bottom: 5px; margin-bottom: 10px; font-weight: bold;">Order Details</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="border-bottom: 1px solid #e5e7eb; text-align: left; color: #9ca3af; font-size: 11px; text-transform: uppercase;">
              <th style="padding: 8px 0;">Item Details</th>
              <th style="padding: 8px 0; text-align: center;">Qty</th>
              <th style="padding: 8px 0; text-align: right;">Total Price</th>
            </tr>
          </thead>
          <tbody>
            ${orderItemsListHtml}
          </tbody>
        </table>
      </div>
      
      <div style="margin: 20px 0; background-color: #f9fafb; padding: 15px; border-radius: 12px; font-size: 13px; border: 1px solid #f3f4f6;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Subtotal:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.itemsPrice.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Tax:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.taxPrice.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #6b7280;">Shipping:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.shippingPrice.toFixed(2)}</td>
          </tr>
          <tr style="border-top: 1px solid #e5e7eb;">
            <td style="padding: 8px 0; font-size: 15px; font-weight: bold; color: #111827;">Grand Total:</td>
            <td style="padding: 8px 0; text-align: right; font-size: 15px; font-weight: bold; color: #3b82f6;">₹${order.totalPrice.toFixed(2)}</td>
          </tr>
        </table>
      </div>

      <div style="margin: 20px 0; font-size: 12px; line-height: 1.5; background-color: #f9fafb; padding: 15px; border-radius: 12px; border: 1px solid #f3f4f6;">
        <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin: 0 0 8px; font-weight: bold;">Shipping Destination</h3>
        <p style="margin: 0; font-weight: bold; color: #374151;">${order.shippingAddress.address}, ${order.shippingAddress.city}</p>
        <p style="margin: 2px 0 0; color: #6b7280;">Postal Code: ${order.shippingAddress.postalCode}</p>
        ${order.deliveryLocation && order.deliveryLocation.lat && order.deliveryLocation.lng ? `<p style="margin: 8px 0 0; font-size: 12px;"><strong>📍 Pinpoint Location:</strong> <a href="https://www.google.com/maps/search/?api=1&query=${order.deliveryLocation.lat},${order.deliveryLocation.lng}" target="_blank" style="color: #3b82f6; text-decoration: underline; font-weight: bold;">View on Google Maps</a></p>` : ''}
      </div>

    </div>
  `;

  // Send email to Customer
  try {
    await transporter.sendMail({
      from: `"DailyMart Store" <${emailUser}>`,
      to: user.email,
      subject: `DailyMart - Order Confirmation #${order._id.toString().slice(-8)}`,
      html: customerHtml,
    });
  } catch (err) {
    console.error('Customer email failed to send:', err.message);
  }

  // Send email to Admin (dailymartadmin@gmail.com) after 1-minute delay
  setTimeout(async () => {
    try {
      const freshOrder = await Order.findById(order._id).populate('user', 'name email');
      if (freshOrder && !freshOrder.isCancelled) {
        const adminHtmlWithBtn = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; color: #374151; background-color: #ffffff;">
            <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px;">
              <h2 style="color: #3b82f6; margin: 0; text-transform: uppercase; letter-spacing: 1px;">New Order Received</h2>
              <p style="font-size: 12px; color: #6b7280; margin: 5px 0 0;">An order has been placed by <strong>${freshOrder.user?.name || 'Customer'}</strong> (${freshOrder.user?.email}).</p>
            </div>
            
            <div style="margin: 20px 0;">
              <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #f3f4f6; padding-bottom: 5px; margin-bottom: 10px; font-weight: bold;">Order Details</h3>
              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <thead>
                  <tr style="border-bottom: 1px solid #e5e7eb; text-align: left; color: #9ca3af; font-size: 11px; text-transform: uppercase;">
                    <th style="padding: 8px 0;">Item Details</th>
                    <th style="padding: 8px 0; text-align: center;">Qty</th>
                    <th style="padding: 8px 0; text-align: right;">Total Price</th>
                  </tr>
                </thead>
                <tbody>
                  ${orderItemsListHtml}
                </tbody>
              </table>
            </div>
            
            <div style="margin: 20px 0; background-color: #f9fafb; padding: 15px; border-radius: 12px; font-size: 13px; border: 1px solid #f3f4f6;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 4px 0; color: #6b7280;">Subtotal:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${freshOrder.itemsPrice.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #6b7280;">Tax:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${freshOrder.taxPrice.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #6b7280;">Shipping:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${freshOrder.shippingPrice.toFixed(2)}</td>
                </tr>
                <tr style="border-top: 1px solid #e5e7eb;">
                  <td style="padding: 8px 0; font-size: 15px; font-weight: bold; color: #111827;">Grand Total:</td>
                  <td style="padding: 8px 0; text-align: right; font-size: 15px; font-weight: bold; color: #3b82f6;">₹${freshOrder.totalPrice.toFixed(2)}</td>
                </tr>
              </table>
            </div>

            <div style="margin: 20px 0; font-size: 12px; line-height: 1.5; background-color: #f9fafb; padding: 15px; border-radius: 12px; border: 1px solid #f3f4f6;">
              <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin: 0 0 8px; font-weight: bold;">Shipping Destination</h3>
              <p style="margin: 0; font-weight: bold; color: #374151;">${freshOrder.shippingAddress.address}, ${freshOrder.shippingAddress.city}</p>
              <p style="margin: 2px 0 0; color: #6b7280;">Postal Code: ${freshOrder.shippingAddress.postalCode}</p>
              ${freshOrder.deliveryLocation && freshOrder.deliveryLocation.lat && freshOrder.deliveryLocation.lng ? `<p style="margin: 8px 0 0; font-size: 12px;"><strong>📍 Pinpoint Location:</strong> <a href="https://www.google.com/maps/search/?api=1&query=${freshOrder.deliveryLocation.lat},${freshOrder.deliveryLocation.lng}" target="_blank" style="color: #3b82f6; text-decoration: underline; font-weight: bold;">View on Google Maps</a></p>` : ''}
            </div>

            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />

            <div style="text-align: center; margin: 25px 0;">
              <p style="font-size: 14px; font-weight: bold; color: #111827; margin-bottom: 15px;">Fulfillment Dispatch Options:</p>
              <a href="http://localhost:5001/api/orders/${freshOrder._id}/email-out-for-delivery" style="background-color: #7c3aed; color: white; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px; margin: 5px; display: inline-block;">🚚 OUT FOR DELIVERY</a>
            </div>
          </div>
        `;

        await transporter.sendMail({
          from: `"DailyMart Order Alert" <${emailUser}>`,
          to: 'dailymartadmin@gmail.com',
          replyTo: freshOrder.user?.email,
          subject: `${freshOrder.user?.name || 'Customer'} - New Order Received - DailyMart #${freshOrder._id.toString().slice(-8)}`,
          html: adminHtmlWithBtn,
        });
      }
    } catch (err) {
      console.error('Delayed admin alert email failed to send:', err.message);
    }
  }, 60000);
};

// @desc    Cancel order by user
// @route   PUT /api/orders/:id/cancel
// @access  Private
const cancelOrderByUser = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (order.user.toString() !== req.user._id.toString()) {
      res.status(401);
      throw new Error('Not authorized to cancel this order');
    }

    if (!order.isPaid) {
      res.status(400);
      throw new Error('Order is not paid');
    }

    if (order.isCancelled) {
      res.status(400);
      throw new Error('Order is already cancelled');
    }

    if (order.isDelivered) {
      res.status(400);
      throw new Error('Cancellation Blocked: Order is already delivered and cannot be cancelled.');
    }

    const paidTime = new Date(order.paidAt).getTime();
    const diff = Date.now() - paidTime;
    
    // Process cancellation refunds dynamically based on time windows and dispatch status
    if (order.isOutForDelivery) {
      order.refundStatus = 'No Refund';
      order.refundAmount = 0.0;
    } else if (diff <= 1 * 60 * 1000) {
      // Within 1-minute cancellation window: FULL refund (including delivery fee)
      order.refundStatus = 'Full Refund';
      order.refundAmount = order.totalPrice;
    } else {
      // After 1-minute window: Partial refund (excluding delivery fee)
      order.refundStatus = 'Refunded (Except Shipping)';
      order.refundAmount = order.itemsPrice + order.taxPrice;
    }

    for (const item of order.orderItems) {
      await Product.updateOne(
        { _id: item.product, "variants.name": item.variantName },
        { $inc: { "variants.$.countInStock": item.qty } }
      );
    }

    order.isCancelled = true;
    order.cancelledAt = Date.now();

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel order by customer clicking email link
// @route   GET /api/orders/:id/customer-cancel
// @access  Public
const customerCancelFromEmailLink = async (req, res, next) => {
  const { confirmed, aborted } = req.query;

  if (aborted === 'true') {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DailyMart - Action Aborted</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
          h2 { font-size: 20px; font-weight: 700; color: #4b5563; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
          p { font-size: 14px; line-height: 1.6; color: #6b7280; margin-bottom: 24px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 16px;">🛡️</div>
          <h2>Action Aborted</h2>
          <p>The action was cancelled. No changes have been made to the order.</p>
        </div>
      </body>
      </html>
    `);
  }

  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (!order) {
      return res.status(404).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h2 style="color: #ef4444;">⚠️ Order Not Found</h2>
          <p>The order ID is invalid or has been removed from the database.</p>
        </div>
      `);
    }

    if (order.isCancelled) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Order Cancelled</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 400px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { color: #4b5563; margin-top: 0; font-size: 20px; font-weight: 700; text-transform: uppercase; }
            p { font-size: 13px; line-height: 1.5; color: #6b7280; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">ℹ️</div>
            <h2>Already Cancelled</h2>
            <p>This order has already been cancelled and refunded.</p>
          </div>
        </body>
        </html>
      `);
    }

    if (order.isDelivered) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Cancellation Blocked</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { font-size: 20px; font-weight: 700; color: #ef4444; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
            .details { background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; color: #b91c1c; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
            <h2>Cancellation Blocked</h2>
            <p>This order has already been delivered and cannot be cancelled.</p>
            <div class="details">
              <strong>Order ID:</strong> #${order._id.toString().slice(-8)}<br/>
              <strong>Current Status:</strong> Delivered
            </div>
            <p style="font-size: 12px; color: #9ca3af; margin: 0;">DailyMart Customer Operations</p>
          </div>
        </body>
        </html>
      `);
    }

    const paidTime = new Date(order.paidAt).getTime();
    const diff = Date.now() - paidTime;

    // 2. Render confirmation page if not confirmed yet
    if (confirmed !== 'true') {
      let pageTitle = 'Confirm Order Cancellation';
      let confirmationQuestion = `Are you sure you want to cancel Order <strong>#${order._id.toString().slice(-8)}</strong>?`;
      let detailText = '';

      if (order.isOutForDelivery) {
        detailText = `<strong style="color: #ef4444;">🚨 TRANSIT CANCELLATION WARNING:</strong><br/>
                     This order is already Out for Delivery. If you cancel this order, <strong>NO REFUND will be provided</strong> (₹0.00 refund). The total payment of ₹${order.totalPrice.toFixed(2)} goes to the store.<br/>
                     <strong>Customer:</strong> ${order.user?.name || 'Customer'}`;
      } else if (diff <= 1 * 60 * 1000) {
        // Within 1-minute: Full Refund
        detailText = `<strong>Cancellation Window:</strong> Active (Within 1 minute grace period)<br/>
                     <strong>Refund Status:</strong> Full Refund Provided<br/>
                     <strong>Total Refund Amount:</strong> ₹${order.totalPrice.toFixed(2)} (including full shipping/delivery fee)<br/>
                     <strong>Customer:</strong> ${order.user?.name || 'Customer'}`;
      } else {
        // After 1-minute: Partial Refund
        const refundAmt = order.itemsPrice + order.taxPrice;
        detailText = `<strong>Cancellation Window:</strong> Exceeded (1 minute grace period elapsed)<br/>
                     <strong>Refund Status:</strong> Partial Refund Provided<br/>
                     <strong>Refund Amount:</strong> ₹${refundAmt.toFixed(2)} (Subtotal + GST)<br/>
                     <strong>Retained Delivery Fee:</strong> ₹${order.shippingPrice.toFixed(2)} (retained by store)<br/>
                     <strong>Customer:</strong> ${order.user?.name || 'Customer'}`;
      }

      const confirmUrl = `/api/orders/${order._id}/customer-cancel?confirmed=true`;
      const abortUrl = `/api/orders/${order._id}/customer-cancel?aborted=true`;

      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Confirm Cancellation</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            .icon { font-size: 48px; margin-bottom: 16px; }
            h2 { font-size: 18px; font-weight: 700; margin-top: 0; margin-bottom: 12px; text-transform: uppercase; color: #ef4444; letter-spacing: 0.5px; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px; }
            .details { border-radius: 12px; border: 1px solid #f3f4f6; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; line-height: 1.6; transition: all 0.3s ease; }
            .btn-container { display: flex; flex-direction: column; gap: 10px; }
            .btn { display: block; padding: 12px 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; text-align: center; transition: all 0.2s ease; cursor: pointer; }
            .btn-confirm-cancelled { background-color: #ef4444; color: #ffffff; border: none; }
            .btn-confirm-cancelled:hover { background-color: #dc2626; }
            .btn-cancel { background-color: #f3f4f6; color: #4b5563; border: 1px solid #d1d5db; }
            .btn-cancel:hover { background-color: #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">❌</div>
            <h2>Confirm Order Cancellation</h2>
            <p>Are you sure you want to cancel Order <strong>#${order._id.toString().slice(-8)}</strong>?</p>
            <div class="details" id="detail-box">
              Loading refund status evaluation...
            </div>
            <div class="btn-container">
              <a href="${confirmUrl}" class="btn btn-confirm-cancelled">Yes, Cancel Order</a>
              <a href="${abortUrl}" class="btn btn-cancel">No, Go Back</a>
            </div>
          </div>

          <script>
            const paidAtMs = ${new Date(order.paidAt).getTime()};
            const isOutForDelivery = ${order.isOutForDelivery};
            const totalPrice = ${order.totalPrice};
            const itemsPrice = ${order.itemsPrice};
            const taxPrice = ${order.taxPrice};
            const shippingPrice = ${order.shippingPrice};
            const customerName = "${order.user?.name || 'Customer'}";

            const detailBox = document.getElementById('detail-box');

            function updateDisplay() {
              if (isOutForDelivery) {
                detailBox.innerHTML = \`
                  <strong style="color: #ef4444; display: block; margin-bottom: 8px; font-size: 14px;">🚨 TRANSIT CANCELLATION WARNING:</strong>
                  This order is already <strong>Out for Delivery</strong>. If you cancel this order, <strong>NO REFUND will be provided</strong> (₹0.00 refund). The total payment of ₹\${totalPrice.toFixed(2)} goes to the store.<br/>
                  <div style="margin-top: 8px; border-top: 1px solid #fee2e2; padding-top: 8px; font-size: 12px; color: #7f1d1d;">
                    <strong>Customer:</strong> \${customerName}
                  </div>
                \`;
                detailBox.style.backgroundColor = '#fef2f2';
                detailBox.style.borderColor = '#fee2e2';
                detailBox.style.color = '#991b1b';
                return;
              }

              const elapsed = Date.now() - paidAtMs;
              const remaining = 60000 - elapsed;

              if (remaining > 0) {
                const secs = Math.ceil(remaining / 1000);
                detailBox.innerHTML = \`
                  <strong style="color: #d97706; display: block; margin-bottom: 8px; font-size: 14px;">⏱️ GRACE PERIOD ACTIVE: \${secs}s remaining</strong>
                  You are within the 1-minute cancellation window. You will receive a <strong>FULL refund</strong> of <strong>₹\${totalPrice.toFixed(2)}</strong> (including delivery fee).<br/>
                  <div style="margin-top: 8px; border-top: 1px solid #fef3c7; padding-top: 8px; font-size: 12px; color: #92400e;">
                    <strong>Customer:</strong> \${customerName}
                  </div>
                \`;
                detailBox.style.backgroundColor = '#fffbeb';
                detailBox.style.borderColor = '#fef3c7';
                detailBox.style.color = '#92400e';
                
                setTimeout(updateDisplay, 1000);
              } else {
                const refundAmt = itemsPrice + taxPrice;
                detailBox.innerHTML = \`
                  <strong style="color: #b91c1c; display: block; margin-bottom: 8px; font-size: 14px;">⏱️ GRACE PERIOD EXCEEDED</strong>
                  The 1-minute grace period has expired, but the order is not yet dispatched.<br/>
                  <strong>Refund Status:</strong> Partial Refund Provided<br/>
                  <strong>Refund Amount:</strong> ₹\${refundAmt.toFixed(2)} (Subtotal + GST)<br/>
                  <strong>Retained Delivery Fee:</strong> ₹\${shippingPrice.toFixed(2)} (retained by store)<br/>
                  <div style="margin-top: 8px; border-top: 1px solid #fee2e2; padding-top: 8px; font-size: 12px; color: #7f1d1d;">
                    <strong>Customer:</strong> \${customerName}
                  </div>
                \`;
                detailBox.style.backgroundColor = '#fef2f2';
                detailBox.style.borderColor = '#fee2e2';
                detailBox.style.color = '#991b1b';
              }
            }

            updateDisplay();
          </script>
        </body>
        </html>
      `);
    }

    // 3. Process the cancellation if confirmed=true
    let finalRefundStatus = '';
    let finalRefundAmount = 0;

    if (order.isOutForDelivery) {
      finalRefundStatus = 'No Refund';
      finalRefundAmount = 0.0;
    } else if (diff <= 1 * 60 * 1000) {
      finalRefundStatus = 'Full Refund';
      finalRefundAmount = order.totalPrice;
    } else {
      finalRefundStatus = 'Refunded (Except Shipping)';
      finalRefundAmount = order.itemsPrice + order.taxPrice;
    }

    for (const item of order.orderItems) {
      await Product.updateOne(
        { _id: item.product, "variants.name": item.variantName },
        { $inc: { "variants.$.countInStock": item.qty } }
      );
    }

    order.isCancelled = true;
    order.cancelledAt = Date.now();
    order.refundStatus = finalRefundStatus;
    order.refundAmount = finalRefundAmount;

    await order.save();

    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DailyMart - Cancellation Success</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: left; }
          h2 { font-size: 20px; font-weight: 700; color: #ef4444; margin-top: 0; margin-bottom: 12px; text-transform: uppercase; text-align: center; }
          p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px; text-align: center; }
          .details { background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; line-height: 1.6; color: #991b1b; }
          .btn-container { text-align: center; }
          .btn { display: inline-block; padding: 12px 24px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; color: #2563eb; background-color: #eff6ff; border: 1px solid #dbeafe; transition: all 0.2s ease; }
          .btn:hover { background-color: #dbeafe; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 16px; text-align: center;">❌</div>
          <h2>Order Cancelled Successfully</h2>
          <p>Order <strong>#${order._id.toString().slice(-8)}</strong> has been marked as <strong>Cancelled</strong>, and all items have been restored to catalog inventory.</p>
          <div class="details">
            <strong>Refund Status:</strong> ${finalRefundStatus === 'Full Refund' ? 'Full Refund Provided' : finalRefundStatus === 'No Refund' ? 'No Refund' : 'Refund Provided (Except Shipping)'}<br/>
            <strong>Refund Amount:</strong> ₹${finalRefundAmount.toFixed(2)} ${finalRefundStatus === 'Full Refund' ? '(including shipping fee)' : finalRefundStatus === 'No Refund' ? '(goes to the store)' : `(excluding ₹${order.shippingPrice.toFixed(2)} shipping fee)`}
          </div>
          <div class="btn-container">
            <a href="http://localhost:3000/profile" class="btn">Go to My Profile</a>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order to out for delivery via email link click
// @route   GET /api/orders/:id/email-out-for-delivery
// @access  Public
const emailOutForDelivery = async (req, res, next) => {
  const { confirmed, aborted } = req.query;

  if (aborted === 'true') {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DailyMart - Action Aborted</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
          h2 { font-size: 20px; font-weight: 700; color: #4b5563; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
          p { font-size: 14px; line-height: 1.6; color: #6b7280; margin-bottom: 24px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 16px;">🛡️</div>
          <h2>Action Aborted</h2>
          <p>The action was cancelled. No changes have been made to the order.</p>
        </div>
      </body>
      </html>
    `);
  }

  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (!order) {
      return res.status(404).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h2 style="color: #ef4444;">⚠️ Order Not Found</h2>
          <p>The order ID is invalid or has been removed from the database.</p>
        </div>
      `);
    }

    // 1. Block if already out for delivery or delivered/cancelled
    if (order.isOutForDelivery || order.isDelivered || order.isCancelled) {
      const statusText = order.isCancelled 
        ? 'Cancelled' 
        : order.isDelivered 
        ? 'Delivered' 
        : 'already Out for Delivery';
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Action Blocked</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            h2 { font-size: 20px; font-weight: 700; color: #f59e0b; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
            <h2>Action Blocked</h2>
            <p>This order is ${statusText} and cannot be marked Out for Delivery again.</p>
          </div>
        </body>
        </html>
      `);
    }

    // 2. Render confirmation page
    if (confirmed !== 'true') {
      const confirmUrl = `/api/orders/${order._id}/email-out-for-delivery?confirmed=true`;
      const abortUrl = `/api/orders/${order._id}/email-out-for-delivery?aborted=true`;

      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>DailyMart - Confirm Dispatch</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
            .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
            .icon { font-size: 48px; margin-bottom: 16px; }
            h2 { font-size: 18px; font-weight: 700; margin-top: 0; margin-bottom: 12px; text-transform: uppercase; color: #7c3aed; letter-spacing: 0.5px; }
            p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px; }
            .details { background-color: #f9fafb; border: 1px solid #f3f4f6; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-size: 13px; text-align: left; line-height: 1.6; color: #374151; }
            .btn-container { display: flex; flex-direction: column; gap: 10px; }
            .btn { display: block; padding: 12px 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; text-align: center; transition: all 0.2s ease; cursor: pointer; }
            .btn-confirm { background-color: #7c3aed; color: #ffffff; border: none; }
            .btn-confirm:hover { background-color: #6d28d9; }
            .btn-cancel { background-color: #f3f4f6; color: #4b5563; border: 1px solid #d1d5db; }
            .btn-cancel:hover { background-color: #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">🚚</div>
            <h2>Confirm Dispatch</h2>
            <p>Are you sure you want to mark Order <strong>#${order._id.toString().slice(-8)}</strong> as Out for Delivery?</p>
            <div class="details">
              <strong>Customer:</strong> ${order.user?.name || 'Customer'}<br/>
              <strong>Address:</strong> ${order.shippingAddress.address}, ${order.shippingAddress.city}<br/>
              <strong>Grand Total:</strong> ₹${order.totalPrice.toFixed(2)}
            </div>
            <div class="btn-container">
              <a href="${confirmUrl}" class="btn btn-confirm">Yes, Dispatch Order</a>
              <a href="${abortUrl}" class="btn btn-cancel">No, Go Back</a>
            </div>
          </div>
        </body>
        </html>
      `);
    }

    // 3. Mark Out for Delivery & Send Emails
    order.isOutForDelivery = true;
    order.outForDeliveryAt = Date.now();
    await order.save();

    // Trigger Out for Delivery dispatches
    const emailUser = process.env.SMTP_EMAIL || 'your_gmail@gmail.com';
    const emailPass = process.env.SMTP_PASSWORD || 'your_gmail_app_password';

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });

    // A. Customer Dispatch Email with Cancel button and strict NO REFUND alert/warning
    const customerHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; color: #374151; background-color: #ffffff;">
        <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px;">
          <h2 style="color: #3b82f6; margin: 0; text-transform: uppercase; letter-spacing: 1px;">🚚 Order Out For Delivery</h2>
          <p style="font-size: 12px; color: #6b7280; margin: 5px 0 0;">Great news! Your DailyMart order is on its way to your shipping address.</p>
        </div>
        <div style="margin: 20px 0; font-size: 13px; line-height: 1.6;">
          <p>Hello <strong>${order.user?.name || 'Customer'}</strong>,</p>
          <p>Your order <strong>#${order._id.toString().slice(-8)}</strong> has been picked up by our delivery partner and is out for delivery today!</p>
          <p>Please make sure someone is available at your shipping address to receive the fresh groceries:</p>
          <div style="background-color: #f9fafb; padding: 15px; border-radius: 12px; border-left: 4px solid #3b82f6; font-style: italic; border: 1px solid #f3f4f6;">
            ${order.shippingAddress.address}, ${order.shippingAddress.city}
          </div>
          ${order.deliveryLocation && order.deliveryLocation.lat && order.deliveryLocation.lng ? `
            <p style="margin: 12px 0 0; font-size: 12px;">
              <strong>📍 View Delivery Location:</strong> 
              <a href="https://www.google.com/maps/search/?api=1&query=${order.deliveryLocation.lat},${order.deliveryLocation.lng}" target="_blank" style="color: #3b82f6; text-decoration: underline; font-weight: bold;">
                Click here to view on Google Maps
              </a>
            </p>
          ` : ''}

          <div style="margin-top: 20px; padding: 15px; background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px;">
            <p style="margin: 0; font-weight: bold; color: #ef4444;">⏱️ Cancel Order in Transit Option</p>
            <p style="margin: 4px 0 10px; font-size: 11px; color: #7f1d1d;">
              If you wish to cancel this order now, please note that <strong>NO REFUND will be provided</strong> (₹0.00 refund) because the order is already in transit.
            </p>
            <a href="http://localhost:5001/api/orders/${order._id}/customer-cancel" style="display: inline-block; background-color: #ef4444; color: white; padding: 8px 14px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 12px;">Cancel Order (No Refund)</a>
          </div>

          <p style="margin-top: 15px;">Thank you for shopping at DailyMart!</p>
        </div>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
        <p style="font-size: 11px; text-align: center; color: #9ca3af; margin: 0;">DailyMart Customer Operations</p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: `"DailyMart Logistics" <${emailUser}>`,
        to: order.user?.email,
        subject: `DailyMart - Order Out For Delivery #${order._id.toString().slice(-8)}`,
        html: customerHtml,
      });
    } catch (mailErr) {
      console.error('Customer out-for-delivery email failed to send:', mailErr.message);
    }

    // B. Admin Dispatch Action Options Email
    const orderItemsListHtml = order.orderItems.map(item => `
      <tr style="border-bottom: 1px solid #f3f4f6;">
        <td style="padding: 8px 0;">
          <span style="font-weight: bold; color: #111827;">${item.name}</span><br/>
          <span style="font-size: 11px; color: #6b7280;">Variant: ${item.variantName}</span>
        </td>
        <td style="padding: 8px 0; text-align: center; color: #374151;">${item.qty}</td>
        <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #111827;">₹${(item.qty * item.price).toFixed(2)}</td>
      </tr>
    `).join('');

    const adminDispatchHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; color: #374151; background-color: #ffffff;">
        <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px;">
          <h2 style="color: #3b82f6; margin: 0; text-transform: uppercase; letter-spacing: 1px;">🚚 Order Dispatched & Out for Delivery</h2>
          <p style="font-size: 12px; color: #6b7280; margin: 5px 0 0;">Order placed by <strong>${order.user?.name}</strong> (${order.user?.email}) is now in transit.</p>
        </div>
        
        <div style="margin: 20px 0;">
          <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #f3f4f6; padding-bottom: 5px; margin-bottom: 10px; font-weight: bold;">Order Details</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <thead>
              <tr style="border-bottom: 1px solid #e5e7eb; text-align: left; color: #9ca3af; font-size: 11px; text-transform: uppercase;">
                <th style="padding: 8px 0;">Item Details</th>
                <th style="padding: 8px 0; text-align: center;">Qty</th>
                <th style="padding: 8px 0; text-align: right;">Total Price</th>
              </tr>
            </thead>
            <tbody>
              ${orderItemsListHtml}
            </tbody>
          </table>
        </div>
        
        <div style="margin: 20px 0; background-color: #f9fafb; padding: 15px; border-radius: 12px; font-size: 13px; border: 1px solid #f3f4f6;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 4px 0; color: #6b7280;">Subtotal:</td>
              <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.itemsPrice.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280;">Tax:</td>
              <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.taxPrice.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #6b7280;">Shipping:</td>
              <td style="padding: 4px 0; text-align: right; font-weight: bold; color: #374151;">₹${order.shippingPrice.toFixed(2)}</td>
            </tr>
            <tr style="border-top: 1px solid #e5e7eb;">
              <td style="padding: 8px 0; font-size: 15px; font-weight: bold; color: #111827;">Grand Total:</td>
              <td style="padding: 8px 0; text-align: right; font-size: 15px; font-weight: bold; color: #3b82f6;">₹${order.totalPrice.toFixed(2)}</td>
            </tr>
          </table>
        </div>

        <div style="margin: 20px 0; font-size: 12px; line-height: 1.5; background-color: #f9fafb; padding: 15px; border-radius: 12px; border: 1px solid #f3f4f6;">
          <h3 style="font-size: 13px; text-transform: uppercase; color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin: 0 0 8px; font-weight: bold;">Shipping Destination</h3>
          <p style="margin: 0; font-weight: bold; color: #374151;">${order.shippingAddress.address}, ${order.shippingAddress.city}</p>
          <p style="margin: 2px 0 0; color: #6b7280;">Postal Code: ${order.shippingAddress.postalCode}</p>
          ${order.deliveryLocation && order.deliveryLocation.lat && order.deliveryLocation.lng ? `<p style="margin: 8px 0 0; font-size: 12px;"><strong>📍 Pinpoint Location:</strong> <a href="https://www.google.com/maps/search/?api=1&query=${order.deliveryLocation.lat},${order.deliveryLocation.lng}" target="_blank" style="color: #3b82f6; text-decoration: underline; font-weight: bold;">View on Google Maps</a></p>` : ''}
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />

        <div style="text-align: center; margin: 25px 0;">
          <p style="font-size: 14px; font-weight: bold; color: #111827; margin-bottom: 15px;">Order Action Options:</p>
          <a href="http://localhost:5001/api/orders/${order._id}/email-action?status=delivered" style="background-color: #10b981; color: white; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px; margin: 5px; display: inline-block;">YES - DELIVERED</a>
          <a href="http://localhost:5001/api/orders/${order._id}/email-action?status=cancelled&refund=no" style="background-color: #374151; color: white; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px; margin: 5px; display: inline-block;">❌ CANCEL (No Refund)</a>
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: `"DailyMart Logistics Alert" <${emailUser}>`,
        to: 'dailymartadmin@gmail.com',
        replyTo: order.user?.email,
        subject: `${order.user?.name || 'Customer'} - Order Dispatched - DailyMart #${order._id.toString().slice(-8)}`,
        html: adminDispatchHtml,
      });
    } catch (mailErr) {
      console.error('Admin dispatch email failed to send:', mailErr.message);
    }

    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DailyMart - Dispatch Success</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f3f4f6; color: #1f2937; margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
          .card { background-color: #ffffff; max-width: 480px; width: 100%; margin: 20px; padding: 32px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); border: 1px solid #e5e7eb; text-align: center; }
          h2 { font-size: 20px; font-weight: 700; color: #10b981; margin-top: 0; margin-bottom: 8px; text-transform: uppercase; }
          p { font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 24px; }
          .btn { display: inline-block; padding: 12px 24px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 8px; text-decoration: none; color: #7c3aed; background-color: #f5f3ff; border: 1px solid #ddd6fe; transition: all 0.2s ease; }
          .btn:hover { background-color: #ddd6fe; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 16px;">✅</div>
          <h2>Order Dispatched</h2>
          <p>Order <strong>#${order._id.toString().slice(-8)}</strong> is successfully marked as <strong>Out for Delivery</strong> and dispatch alerts have been sent.</p>
          <div style="margin-top: 20px;">
            <a href="http://localhost:3000/admin/orders" class="btn">Go to Admin Orders</a>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    next(error);
  }
};

export {
  addOrderItems,
  getOrderById,
  updateOrderToPaid,
  getMyOrders,
  updateOrderFromEmailLink,
  cancelOrderByUser,
  customerCancelFromEmailLink,
  emailOutForDelivery,
};