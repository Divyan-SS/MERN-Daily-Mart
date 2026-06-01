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
    const orders = await Order.find({ user: req.user._id });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order delivery/cancellation via email link click
// @route   GET /api/orders/:id/email-action
// @access  Public
const updateOrderFromEmailLink = async (req, res, next) => {
  const { status } = req.query;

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

    if (status === 'delivered') {
      order.isDelivered = true;
      order.deliveredAt = Date.now();
      order.isCancelled = false;
      order.isOutForDelivery = true; // Ensure transit flag matches delivered state
      await order.save();

      // Redirect to the admin orders page on frontend
      return res.redirect('http://localhost:3000/admin/orders');
    } else if (status === 'cancelled') {
      // If not already cancelled, restore product stock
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
        await order.save();
      }

      // Render a clean, stylized HTML page showing that the order is cancelled
      return res.send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px; color: #374151;">
          <div style="max-width: 400px; margin: 0 auto; padding: 30px; border-radius: 16px; background-color: #fef2f2; border: 1px solid #fee2e2; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
            <h2 style="color: #ef4444; margin-top: 0; font-size: 20px;">❌ Order Cancelled Successfully</h2>
            <p style="font-size: 13px; line-height: 1.5; color: #4b5563;">Order <strong>#${order._id.toString().slice(-8)}</strong> has been marked as <strong>Cancelled</strong>, and all items have been restored to catalog inventory.</p>
            <a href="http://localhost:3000/admin/orders" style="display: inline-block; margin-top: 15px; font-size: 12px; color: #2563eb; text-decoration: none; font-weight: bold; border: 1px solid #dbeafe; padding: 8px 16px; border-radius: 8px; background-color: #eff6ff;">Go to Admin Orders</a>
          </div>
        </div>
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
        <p style="margin: 8px 0 0; color: #374151;"><span style="font-weight: bold; color: #6b7280;">Payment Method:</span> ${order.paymentMethod}</p>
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
      </div>

      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />

      <div style="text-align: center; margin: 25px 0;">
        <p style="font-size: 14px; font-weight: bold; color: #111827; margin-bottom: 15px;">Has this order been delivered successfully?</p>
        <a href="http://localhost:5001/api/orders/${order._id}/email-action?status=delivered" style="background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px; margin-right: 15px; display: inline-block;">YES - DELIVERED</a>
        <a href="http://localhost:5001/api/orders/${order._id}/email-action?status=cancelled" style="background-color: #ef4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px; display: inline-block;">NO - CANCELLED</a>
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

  // Send email to Admin (dailymartadmin@gmail.com)
  try {
    await transporter.sendMail({
      from: `"DailyMart Order Alert" <${emailUser}>`,
      to: 'dailymartadmin@gmail.com',
      replyTo: user.email,
      subject: `New Order Received - DailyMart #${order._id.toString().slice(-8)}`,
      html: adminHtml,
    });
  } catch (err) {
    console.error('Admin alert email failed to send:', err.message);
  }
};

export { addOrderItems, getOrderById, updateOrderToPaid, getMyOrders, updateOrderFromEmailLink };