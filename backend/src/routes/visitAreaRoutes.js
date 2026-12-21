import { Router } from 'express';
import {
  getPublicVisitAreas,
  listVisitAreas,
  createVisitArea,
  createVisitAreaSchema,
  updateVisitArea,
  updateVisitAreaSchema,
  toggleVisitAreaStatus,
  updateVisitAreaStatusSchema,
  deleteVisitArea
} from '../controllers/visitAreaController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/public', getPublicVisitAreas);

router.get(
  '/',
  authenticate,
  requirePermission('manage_application_settings'),
  listVisitAreas
);

router.post(
  '/',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(createVisitAreaSchema),
  createVisitArea
);

router.put(
  '/:id',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(updateVisitAreaSchema),
  updateVisitArea
);

router.patch(
  '/:id/status',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(updateVisitAreaStatusSchema),
  toggleVisitAreaStatus
);

router.delete(
  '/:id',
  authenticate,
  requirePermission('manage_application_settings'),
  deleteVisitArea
);

export default router;
