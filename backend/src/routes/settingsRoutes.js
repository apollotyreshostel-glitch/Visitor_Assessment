import { Router } from 'express';
import {
  getPublicSettings,
  getAdminSettings,
  updateAppearanceSettings,
  appearanceSchema,
  updateContentSettings,
  contentSchema,
  updateValiditySettings,
  validitySchema
} from '../controllers/settingsController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/public', getPublicSettings);
router.get(
  '/',
  authenticate,
  requirePermission('manage_application_settings'),
  getAdminSettings
);
router.put(
  '/appearance',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(appearanceSchema),
  updateAppearanceSettings
);
router.put(
  '/content',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(contentSchema),
  updateContentSettings
);
router.put(
  '/validity',
  authenticate,
  requirePermission('manage_application_settings'),
  validateBody(validitySchema),
  updateValiditySettings
);

export default router;
