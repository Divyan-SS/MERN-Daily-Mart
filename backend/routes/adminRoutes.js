// backend/routes/adminRoutes.js
import express from 'express';
import {
  getAnalytics,
  createProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  updateOrderToDelivered,
  getUsers,
} from '../controllers/adminController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Intercept all endpoints below with authentication and administrative protection checks
router.use(protect);
router.use(admin);

router.route('/analytics').get(getAnalytics);
router.route('/products').post(createProduct);
router.route('/products/:id').put(updateProduct).delete(deleteProduct);
router.route('/orders').get(getOrders);
router.route('/orders/:id/deliver').put(updateOrderToDelivered);
router.route('/users').get(getUsers);

export default router;