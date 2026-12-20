import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/authMiddleware.js';
import { validate } from '../../middlewares/validateMiddleware.js';
import { flashcardsController } from './flashcards.controller.js';
import {
  getBatchSchema,
  getReviewSchema,
  recordProgressSchema,
  reviewCardSchema,
} from './flashcards.validation.js';

const router = Router();

router.get('/batch', optionalAuth, validate(getBatchSchema), flashcardsController.getBatch);
router.post('/progress', requireAuth, validate(recordProgressSchema), flashcardsController.recordProgress);
router.get('/review/summary', requireAuth, flashcardsController.getReviewSummary);
router.get('/review', requireAuth, validate(getReviewSchema), flashcardsController.getReviewCards);
router.post('/review/:flashcardId', requireAuth, validate(reviewCardSchema), flashcardsController.reviewCard);

export default router;
