import { Router } from 'express';
import {
  searchCheckingVisitors,
  getCheckingVisitorById
} from '../controllers/checkingController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();

router.get('/search', authenticate, requirePermission('access_checking'), searchCheckingVisitors);
router.get('/:id', authenticate, requirePermission('access_checking'), getCheckingVisitorById);

export default router;
