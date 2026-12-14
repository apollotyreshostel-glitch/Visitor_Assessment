import { Router } from 'express';
import {
  getPublicVisitorInit,
  submitPublicAssessment,
  submitAssessmentSchema,
  finalizePublicVisitorRegistration,
  finalRegisterSchema
} from '../controllers/visitorPublicController.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/public/init', getPublicVisitorInit);
router.post(
  '/public/assessment/submit',
  validateBody(submitAssessmentSchema),
  submitPublicAssessment
);
router.post(
  '/public/register',
  validateBody(finalRegisterSchema),
  finalizePublicVisitorRegistration
);

export default router;
