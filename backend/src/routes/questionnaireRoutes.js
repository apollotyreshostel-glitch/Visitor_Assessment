import { Router } from 'express';
import {
  getQuestionnaire,
  updateQuestionnaireMeta,
  metaInputSchema,
  addQuestion,
  questionInputSchema,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  reorderSchema,
  publishQuestionnaire,
  getQuestionnaireVersions,
  importOfficialDraft
} from '../controllers/questionnaireController.js';
import { authenticate } from '../middleware/auth.js';
import { requireAnyPermission, requirePermission, requireSuperAdmin } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get(
  '/',
  authenticate,
  requireAnyPermission(
    'add_questions',
    'edit_questions',
    'delete_questions',
    'manage_qr_code'
  ),
  getQuestionnaire
);
router.get(
  '/versions',
  authenticate,
  requireAnyPermission(
    'add_questions',
    'edit_questions',
    'delete_questions',
    'view_assessment_panel'
  ),
  getQuestionnaireVersions
);
router.put(
  '/meta',
  authenticate,
  requirePermission('edit_questions'),
  validateBody(metaInputSchema),
  updateQuestionnaireMeta
);
router.post(
  '/questions',
  authenticate,
  requirePermission('add_questions'),
  validateBody(questionInputSchema),
  addQuestion
);
router.put(
  '/questions/:questionId',
  authenticate,
  requirePermission('edit_questions'),
  validateBody(questionInputSchema),
  updateQuestion
);
router.delete(
  '/questions/:questionId',
  authenticate,
  requirePermission('delete_questions'),
  deleteQuestion
);
router.patch(
  '/reorder',
  authenticate,
  requirePermission('edit_questions'),
  validateBody(reorderSchema),
  reorderQuestions
);
router.post(
  '/publish',
  authenticate,
  requireAnyPermission('add_questions', 'edit_questions'),
  publishQuestionnaire
);
router.post('/import-official', authenticate, requireSuperAdmin, importOfficialDraft);

export default router;
