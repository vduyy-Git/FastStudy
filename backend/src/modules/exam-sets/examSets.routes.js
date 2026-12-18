import { Router } from 'express';
import { requireAuth } from '../../middlewares/authMiddleware.js';
import { uploadDocx } from '../../middlewares/uploadMiddleware.js';
import { validate } from '../../middlewares/validateMiddleware.js';
import { examSetsController } from './examSets.controller.js';
import {
  examSetIdParamSchema,
  importExamSetSchema,
  listExamSetsSchema,
} from './examSets.validation.js';

const router = Router();

router.get('/', requireAuth, validate(listExamSetsSchema), examSetsController.list);
router.post('/extract-word', uploadDocx.single('file'), examSetsController.extractWord);
router.get('/:id', requireAuth, validate(examSetIdParamSchema), examSetsController.detail);
router.post(
  '/import',
  requireAuth,
  uploadDocx.single('file'),
  validate(importExamSetSchema),
  examSetsController.import
);
router.delete('/:id', requireAuth, validate(examSetIdParamSchema), examSetsController.remove);

export default router;
