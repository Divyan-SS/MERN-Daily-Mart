// backend/controllers/adminController.js
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import nodemailer from 'nodemailer';

// @desc    Get dashboard metrics and sales summary aggregates
// @route   GET /api/admin/analytics
// @access  Private/Admin
const getAnalytics = async (req, res, next) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalUsers = await User.countDocuments();

    // Sums aggregated totals across both regular and routine order items seamlessly
    const salesData = await Order.aggregate([
      { $match: { isPaid: true } },
      { $group: { _id: null, totalSales: { $sum: { $subtract: ['$totalPrice', { $ifNull: ['$refundAmount', 0] }] } } } },
    ]);

    const totalSales = salesData.length > 0 ? salesData[0].totalSales : 0;

    // 1. Sales and Order Trends for the last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6); // past 7 days including today
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const rawTrends = await Order.aggregate([
      { 
        $match: { 
          isPaid: true, 
          createdAt: { $gte: sevenDaysAgo } 
        } 
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          sales: { $sum: { $subtract: ['$totalPrice', { $ifNull: ['$refundAmount', 0] }] } },
          orders: { $sum: { $cond: [{ $eq: ['$isCancelled', true] }, 0, 1] } }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Fill in missing days so the chart always displays exactly 7 days
    const trends = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const match = rawTrends.find(t => t._id === dateStr);
      trends.push({
        date: dateStr,
        sales: match ? match.sales : 0,
        orders: match ? match.orders : 0
      });
    }

    // 2. Low Stock Products (any product with a variant having countInStock < 10)
    const lowStockProducts = await Product.find({
      'variants.countInStock': { $lt: 10 }
    }).select('name image variants');

    // 3. Top-selling products
    const topSelling = await Order.aggregate([
      { $match: { isPaid: true, isCancelled: { $ne: true } } },
      { $unwind: '$orderItems' },
      {
        $group: {
          _id: '$orderItems.product',
          name: { $first: '$orderItems.name' },
          image: { $first: '$orderItems.image' },
          totalQty: { $sum: '$orderItems.qty' },
          totalSales: { $sum: { $multiply: ['$orderItems.qty', '$orderItems.price'] } }
        }
      },
      { $sort: { totalQty: -1 } },
      { $limit: 5 }
    ]);

    // 4. Top spending customers
    const topCustomers = await Order.aggregate([
      { $match: { isPaid: true } },
      {
        $group: {
          _id: '$user',
          totalSpend: { $sum: { $subtract: ['$totalPrice', { $ifNull: ['$refundAmount', 0] }] } },
          totalOrders: { $sum: { $cond: [{ $eq: ['$isCancelled', true] }, 0, 1] } }
        }
      },
      { $sort: { totalSpend: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      { $unwind: '$userInfo' },
      {
        $project: {
          name: '$userInfo.name',
          email: '$userInfo.email',
          totalSpend: 1,
          totalOrders: 1
        }
      }
    ]);

    res.json({
      totalOrders,
      totalProducts,
      totalUsers,
      totalSales,
      trends,
      lowStockProducts,
      topSelling,
      topCustomers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a fresh product document entry
// @route   POST /api/admin/products
// @access  Private/Admin
const createProduct = async (req, res, next) => {
  const { name, description, image, brand, category, rating, gst, variants } = req.body;

  try {
    const product = new Product({
      name: name || 'Sample Name',
      image: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
      brand: brand || 'Sample Brand',
      category: category || 'Sample Category',
      description: description || 'Sample Description',
      rating: Number(rating) || 0,
      gst: Number(gst) || 0,
      variants: variants || [{ name: 'Default Pack', price: 0, originalPrice: 0, countInStock: 0 }],
    });

    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
  } catch (error) {
    next(error);
  }
};

// @desc    Modify parameters on an existing catalog document
// @route   PUT /api/admin/products/:id
// @access  Private/Admin
const updateProduct = async (req, res, next) => {
  const { name, description, image, brand, category, rating, gst, variants } = req.body;

  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      product.name = name || product.name;
      product.description = description || product.description;
      product.image = image || product.image;
      product.brand = brand || product.brand;
      product.category = category || product.category;
      product.rating = rating !== undefined ? Number(rating) : product.rating;
      product.gst = gst !== undefined ? Number(gst) : product.gst;
      product.variants = variants || product.variants;

      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404);
      throw new Error('Product document mapping not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Purge an entry from the global index ledger
// @route   DELETE /api/admin/products/:id
// @access  Private/Admin
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      await Product.deleteOne({ _id: req.params.id });
      res.json({ message: 'Product successfully removed from global database ledger' });
    } else {
      res.status(404);
      throw new Error('Product document mapping not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Fetch all transaction logs with owner profiles attached
// @route   GET /api/admin/orders
// @access  Private/Admin
const getOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({}).populate('user', 'id name').sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle shipment completion flag
// @route   PUT /api/admin/orders/:id/deliver
// @access  Private/Admin
const updateOrderToDelivered = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      order.isDelivered = true;
      order.deliveredAt = Date.now();

      const updatedOrder = await order.save();
      res.json(updatedOrder);
    } else {
      res.status(404);
      throw new Error('Order transaction row not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Fetch all registered application profiles
// @route   GET /api/admin/users
// @access  Private/Admin
const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({});
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// @desc    Restock a product variant
// @route   PUT /api/admin/products/:id/restock
// @access  Private/Admin
const restockProductVariant = async (req, res, next) => {
  const { variantId, countInStock } = req.body;

  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      const variant = product.variants.id(variantId);
      if (variant) {
        variant.countInStock = Number(countInStock);
        const updatedProduct = await product.save();
        res.json(updatedProduct);
      } else {
        res.status(404);
        throw new Error('Product variant not found');
      }
    } else {
      res.status(404);
      throw new Error('Product not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update order to out for delivery
// @route   PUT /api/admin/orders/:id/out-for-delivery
// @access  Private/Admin
const updateOrderToOutForDelivery = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (order) {
      order.isOutForDelivery = true;
      order.outForDeliveryAt = Date.now();
      
      const updatedOrder = await order.save();

      // Send out for delivery email to the customer
      const emailUser = process.env.SMTP_EMAIL || 'your_gmail@gmail.com';
      const emailPass = process.env.SMTP_PASSWORD || 'your_gmail_app_password';

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      });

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
        console.error('Out-for-delivery email failed to send:', mailErr.message);
      }

      // Send dispatch alert email to the admin/store (dailymartadmin@gmail.com) with active action options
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

      res.json(updatedOrder);
    } else {
      res.status(404);
      throw new Error('Order not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Manually update order details
// @route   PUT /api/admin/orders/:id
// @access  Private/Admin
const updateOrder = async (req, res, next) => {
  const { isPaid, isDelivered, isOutForDelivery, isCancelled, refundStatus, refundAmount } = req.body;

  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      // Manage product inventory stock levels during manual cancellation state changes
      if (isCancelled && !order.isCancelled) {
        // Cancelled: Restore inventory stock counts
        for (const item of order.orderItems) {
          await Product.updateOne(
            { _id: item.product, "variants.name": item.variantName },
            { $inc: { "variants.$.countInStock": item.qty } }
          );
        }
        order.cancelledAt = Date.now();
      } else if (!isCancelled && order.isCancelled) {
        // Restored from cancellation: Reduce stock counts again
        for (const item of order.orderItems) {
          await Product.updateOne(
            { _id: item.product, "variants.name": item.variantName },
            { $inc: { "variants.$.countInStock": -item.qty } }
          );
        }
        order.cancelledAt = undefined;
      }

      order.isPaid = isPaid !== undefined ? isPaid : order.isPaid;
      order.isDelivered = isDelivered !== undefined ? isDelivered : order.isDelivered;
      order.isOutForDelivery = isOutForDelivery !== undefined ? isOutForDelivery : order.isOutForDelivery;
      order.isCancelled = isCancelled !== undefined ? isCancelled : order.isCancelled;

      if (order.isPaid && !order.paidAt) {
        order.paidAt = Date.now();
      }
      if (order.isDelivered && !order.deliveredAt) {
        order.deliveredAt = Date.now();
      }
      if (order.isOutForDelivery && !order.outForDeliveryAt) {
        order.outForDeliveryAt = Date.now();
      }

      order.refundStatus = refundStatus !== undefined ? refundStatus : order.refundStatus;
      order.refundAmount = refundAmount !== undefined ? Number(refundAmount) : order.refundAmount;

      const updatedOrder = await order.save();
      res.json(updatedOrder);
    } else {
      res.status(404);
      throw new Error('Order not found');
    }
  } catch (error) {
    next(error);
  }
};

export {
  getAnalytics,
  createProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  updateOrderToDelivered,
  getUsers,
  restockProductVariant,
  updateOrderToOutForDelivery,
  updateOrder,
};