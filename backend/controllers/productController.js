// backend/controllers/productController.js
import Product from '../models/Product.js';

// @desc     Fetch all products with optional keyword fuzzy matching
// @route    GET /api/products
// @access   Public
const getProducts = async (req, res, next) => {
  try {
    const keyword = req.query.keyword
      ? {
          name: {
            $regex: req.query.keyword,
            $options: 'i', // Case-insensitive matching
          },
        }
      : {};

    // Retrieves products natively along with their dynamic nested variant arrays
    const products = await Product.find({ ...keyword });
    res.json(products);
  } catch (error) {
    next(error);
  }
};

// @desc     Fetch single product by its ObjectId index
// @route    GET /api/products/:id
// @access   Public
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      res.json(product);
    } else {
      res.status(404);
      throw new Error('Product catalog match entry not found');
    }
  } catch (error) {
    next(error);
  }
};

// @desc     Create a new product listing in database repository
// @route    POST /api/admin/products
// @access   Private/Admin
const createProduct = async (req, res, next) => {
  try {
    const { name, image, brand, category, description, rating, variants } = req.body;

    const product = new Product({
      name,
      image,
      brand,
      category,
      description,
      rating: Number(rating) || 0, // Natively captures dynamic stars values from payload object
      variants
    });

    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
  } catch (error) {
    next(error);
  }
};

// @desc     Update existing product fields mapping structures
// @route    PUT /api/admin/products/:id
// @access   Private/Admin
const updateProduct = async (req, res, next) => {
  try {
    const { name, image, brand, category, description, rating, variants } = req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
      product.name = name;
      product.image = image;
      product.brand = brand;
      product.category = category;
      product.description = description;
      product.rating = Number(rating) || 0; // Synchronizes the modified rating score data securely
      product.variants = variants;

      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404);
      throw new Error('Product not found for modification update parameters');
    }
  } catch (error) {
    next(error);
  }
};

// @desc     Delete single product record layout permanently
// @route    DELETE /api/admin/products/:id
// @access   Private/Admin
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      await product.deleteOne();
      res.json({ message: 'Product successfully removed from database records' });
    } else {
      res.status(404);
      throw new Error('Product targeted for clearance wipe not found');
    }
  } catch (error) {
    next(error);
  }
};

export { getProducts, getProductById, createProduct, updateProduct, deleteProduct };