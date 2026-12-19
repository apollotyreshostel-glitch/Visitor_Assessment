import { Router } from 'express';
import {
  getAssessments,
  getAssessmentDetail,
  deleteAssessment
} from '../controllers/assessmentController.js';
import {
  downloadBulkAssessmentTemplate,
  previewBulkAssessments,
  executeBulkAssessmentImport,
  getBulkImportHistory,
  downloadBulkImportReport
} from '../controllers/assessmentBulkController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireSuperAdmin } from '../middleware/authorize.js';

const router = Router();

router.get('/', authenticate, requirePermission('view_assessment_panel'), getAssessments);

// Bulk Excel Upload endpoints (must precede '/:id')
router.get('/bulk-template', authenticate, requireSuperAdmin, downloadBulkAssessmentTemplate);
router.post('/bulk-preview', authenticate, requireSuperAdmin, previewBulkAssessments);
router.post('/bulk-import', authenticate, requireSuperAdmin, executeBulkAssessmentImport);
router.get('/bulk-history', authenticate, requireSuperAdmin, getBulkImportHistory);
router.get('/bulk-report/:batchId/:type', authenticate, requireSuperAdmin, downloadBulkImportReport);

router.get(
  '/:id',
  authenticate,
  requirePermission('view_assessment_details'),
  getAssessmentDetail
);

router.delete('/:id', authenticate, requireSuperAdmin, deleteAssessment);

export default router;
