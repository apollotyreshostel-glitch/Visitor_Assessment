import { Router } from 'express';
import { listPermissions } from '../controllers/permissionController.js';
import { authenticate } from '../middleware/auth.js';
import { requireAnyPermission } from '../middleware/authorize.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requireAnyPermission('manage_permissions', 'manage_users'),
  listPermissions
);

export default router;
