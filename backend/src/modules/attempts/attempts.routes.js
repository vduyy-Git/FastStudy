import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { validate } from '../../middlewares/validateMiddleware.js';
import { attemptsController } from './attempts.controller.js';
import {
  answerQuestionSchema,
  attemptIdParamSchema,
  startAttemptSchema,
  wrongQuestionsQuerySchema,
} from './attempts.validation.js';

const router = Router();

router.get('/history/me', requireAuth, attemptsController.myHistory);
router.get(
  '/wrong-questions/me',
  requireAuth,
  validate(wrongQuestionsQuerySchema),
  attemptsController.myWrongQuestions
);

router.post('/', requireAuth, validate(startAttemptSchema), attemptsController.start);
router.get('/:attemptId', requireAuth, validate(attemptIdParamSchema), attemptsController.detail);
router.put('/:attemptId/answers', requireAuth, validate(answerQuestionSchema), attemptsController.answer);
router.post('/:attemptId/submit', requireAuth, validate(attemptIdParamSchema), attemptsController.submit);

export default router;
