import { Router } from 'express';
import {
  FREE_SHIPPING_THRESHOLD,
  JAPA_INFO,
  STANDARD_SHIPPING_FEE,
} from '../config/restaurant.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import * as authController from '../controllers/authController.js';
import * as menuController from '../controllers/menuController.js';
import * as promoController from '../controllers/promoController.js';
import * as orderController from '../controllers/orderController.js';
import * as reservationController from '../controllers/reservationController.js';
import * as uploadController from '../controllers/uploadController.js';
import * as reviewController from '../controllers/reviewController.js';

const router = Router();

// Health & restaurant info
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'japa-backend',
    timestamp: new Date().toISOString(),
  });
});

router.get('/info', (_req, res) => {
  res.json({
    success: true,
    data: {
      restaurant: JAPA_INFO,
      shipping: {
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        standardShippingFee: STANDARD_SHIPPING_FEE,
      },
    },
  });
});

// Auth (Admin / Staff)
router.post('/auth/login', authController.login);
router.get('/auth/me', requireAuth, authController.getMe);

// Upload (Admin)
router.post(
  '/upload/image',
  requireAuth,
  requireAdmin,
  uploadController.uploadDishImageMiddleware,
  uploadController.handleUploadDishImage
);

// Menu
router.get('/menu/categories', menuController.getCategories);
router.get('/menu/items', menuController.getMenuItems);
router.get('/menu/items/:id', menuController.getMenuItemById);
router.post('/menu/items', requireAuth, requireAdmin, menuController.createMenuItem);
router.patch('/menu/items/:id', requireAuth, requireAdmin, menuController.updateMenuItem);
router.delete('/menu/items/:id', requireAuth, requireAdmin, menuController.deleteMenuItem);

// Promo codes
router.get('/promos', promoController.getActivePromos);
router.post('/promos/validate', promoController.validatePromo);
router.post('/promos', requireAuth, requireAdmin, promoController.createPromo);
router.delete('/promos/:code', requireAuth, requireAdmin, promoController.deletePromo);

// Orders
router.post('/orders', orderController.createOrder);
router.get('/orders', orderController.listOrders);
router.get('/orders/:id', orderController.getOrderById);
router.patch('/orders/:id/status', orderController.updateOrderStatus);

// Reservations
router.get('/reservations/slots', reservationController.getTimeSlots);
router.post('/reservations', reservationController.createReservation);
router.get('/reservations', reservationController.listReservations);
router.get('/reservations/:id', reservationController.getReservationById);
router.patch('/reservations/:id/status', requireAuth, reservationController.updateReservationStatus);

// Reviews
router.get('/reviews', reviewController.listReviews);
router.post('/reviews', reviewController.createReview);
router.delete('/reviews/:id', requireAuth, requireAdmin, reviewController.deleteReview);

export default router;
