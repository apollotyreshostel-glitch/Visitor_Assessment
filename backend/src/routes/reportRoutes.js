import { Router } from 'express';
import {
  getVisitorReports,
  getVisitorReportDetail,
  getVisitorHealthDeclaration
} from '../controllers/reportsController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireSuperAdmin } from '../middleware/authorize.js';

const router = Router();

router.get('/visitors', authenticate, requirePermission('view_reports'), getVisitorReports);
router.get(
  '/visitors/:id',
  authenticate,
  requirePermission('view_reports'),
  getVisitorReportDetail
);
router.get(
  '/visitors/:id/health-declaration',
  authenticate,
  requireSuperAdmin,
  getVisitorHealthDeclaration
);

export default router;
