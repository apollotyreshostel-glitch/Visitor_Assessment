import { Router } from 'express';
import {
  listRoles,
  createRole,
  createRoleSchema,
  updateRole,
  updateRoleSchema
} from '../controllers/roleController.js';
import { authenticate } from '../middleware/auth.js';
import { requireAnyPermission, requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requireAnyPermission('manage_permissions', 'manage_users'),
  listRoles
);
router.post(
  '/',
  authenticate,
  requirePermission('manage_permissions'),
  validateBody(createRoleSchema),
  createRole
);
router.put(
  '/:id',
  authenticate,
  requirePermission('manage_permissions'),
  validateBody(updateRoleSchema),
  updateRole
);

export default router;
