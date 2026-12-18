import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/authMiddleware.js';
import { uploadDocx } from '../../middlewares/uploadMiddleware.js';
import { validate } from '../../middlewares/validateMiddleware.js';
import { examSetsController } from './examSets.controller.js';
import {
  examSetIdParamSchema,
  importExamSetSchema,
  listExamSetsSchema,
} from './examSets.validation.js';

const router = Router();

router.get('/', optionalAuth, validate(listExamSetsSchema), examSetsController.list);
router.get('/:id', optionalAuth, validate(examSetIdParamSchema), examSetsController.detail);
router.post(
  '/import',
  optionalAuth,
  uploadDocx.single('file'),
  validate(importExamSetSchema),
  examSetsController.import
);
router.delete('/:id', requireAuth, validate(examSetIdParamSchema), examSetsController.remove);

export default router;
