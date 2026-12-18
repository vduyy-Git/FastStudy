import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/authMiddleware.js';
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

router.post('/', optionalAuth, validate(startAttemptSchema), attemptsController.start);
router.get('/:attemptId', optionalAuth, validate(attemptIdParamSchema), attemptsController.detail);
router.put('/:attemptId/answers', optionalAuth, validate(answerQuestionSchema), attemptsController.answer);
router.post('/:attemptId/submit', optionalAuth, validate(attemptIdParamSchema), attemptsController.submit);

export default router;
