import { Router } from 'express';
import { getQrInfo, updateQrConfig, updateQrSchema } from '../controllers/qrController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', authenticate, requirePermission('manage_qr_code'), getQrInfo);
router.put(
  '/',
  authenticate,
  requirePermission('manage_qr_code'),
  validateBody(updateQrSchema),
  updateQrConfig
);

export default router;
