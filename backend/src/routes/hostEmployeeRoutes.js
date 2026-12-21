import { Router } from 'express';
import {
  getPublicHostEmployees,
  listHostEmployees,
  createHostEmployee,
  createHostEmployeeSchema,
  updateHostEmployee,
  updateHostEmployeeSchema,
  toggleHostEmployeeStatus,
  updateHostEmployeeStatusSchema,
  deleteHostEmployee
} from '../controllers/hostEmployeeController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/public', getPublicHostEmployees);

router.get(
  '/',
  authenticate,
  requirePermission('manage_application_settings'),
  listHostEmployees
);

router.post(
  '/',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(createHostEmployeeSchema),
  createHostEmployee
);

router.put(
  '/:id',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(updateHostEmployeeSchema),
  updateHostEmployee
);

router.patch(
  '/:id/status',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(updateHostEmployeeStatusSchema),
  toggleHostEmployeeStatus
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('manage_application_settings'),
  deleteHostEmployee
);

export default router;
