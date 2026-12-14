import { Router } from 'express';
import {
  listUsers,
  createUser,
  createUserSchema,
  updateUser,
  updateUserSchema,
  resetUserPassword,
  resetPasswordSchema
} from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', authenticate, requirePermission('manage_users'), listUsers);
router.post(
  '/',
  authenticate,
  requirePermission('manage_users'),
  validateBody(createUserSchema),
  createUser
);
router.put(
  '/:id',
  authenticate,
  requirePermission('manage_users'),
  validateBody(updateUserSchema),
  updateUser
);
router.post(
  '/:id/reset-password',
  authenticate,
  requirePermission('manage_users'),
  validateBody(resetPasswordSchema),
  resetUserPassword
);

export default router;
