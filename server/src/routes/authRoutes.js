import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { login, me, setupMfa, enableMfa, reverifyMfa } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { handleValidation } from '../middleware/error.js';

const router = Router();

// Throttle login attempts (defensive).
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50, standardHeaders: true, legacyHeaders: false });

router.post(
  '/login',
  loginLimiter,
  body('username').notEmpty(),
  body('password').notEmpty(),
  handleValidation,
  login
);

router.get('/me', requireAuth, me);
router.post('/mfa/setup', requireAuth, setupMfa);
router.post('/mfa/enable', requireAuth, body('otp').notEmpty(), handleValidation, enableMfa);
router.post('/reverify', requireAuth, body('otp').notEmpty(), handleValidation, reverifyMfa);

export default router;
