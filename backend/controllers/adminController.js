// backend/controllers/adminController.js
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';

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
      { $group: { _id: null, totalSales: { $sum: '$totalPrice' } } },
    ]);

    const totalSales = salesData.length > 0 ? salesData[0].totalSales : 0;

    res.json({
      totalOrders,
      totalProducts,
      totalUsers,
      totalSales,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a fresh product document entry
// @route   POST /api/admin/products
// @access  Private/Admin
const createProduct = async (req, res, next) => {
  // Destructured target payload properties to catch incoming text and stars variables
  const { name, description, image, brand, category, rating, variants } = req.body;

  try {
    const product = new Product({
      name: name || 'Sample Name',
      image: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
      brand: brand || 'Sample Brand',
      category: category || 'Sample Category',
      description: description || 'Sample Description',
      rating: Number(rating) || 0, // FIXED: Persists rating configuration scores inside initialization documents
      // Dynamically handles nested dynamic variations (and our new high-contrast offer prices)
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
  // Destructured target payload properties to catch incoming text and stars variables
  const { name, description, image, brand, category, rating, variants } = req.body;

  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      product.name = name || product.name;
      product.description = description || product.description;
      product.image = image || product.image;
      product.brand = brand || product.brand;
      product.category = category || product.category;
      product.rating = rating !== undefined ? Number(rating) : product.rating; // FIXED: Maps altered scores safely to avoid resetting to 0 if passing empty bounds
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
    const orders = await Order.find({}).populate('user', 'id name');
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

export {
  getAnalytics,
  createProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  updateOrderToDelivered,
  getUsers,
};