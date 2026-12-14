import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();

router.get('/summary', authenticate, requirePermission('view_dashboard'), getDashboardSummary);

export default router;
