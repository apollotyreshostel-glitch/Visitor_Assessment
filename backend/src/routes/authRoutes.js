import { Router } from 'express';
import {
  login,
  loginSchema,
  getMe,
  changePassword,
  changePasswordSchema,
  logout
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/login', validateBody(loginSchema), login);
router.get('/me', authenticate, getMe);
router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  changePassword
);
router.post('/logout', authenticate, logout);

export default router;
