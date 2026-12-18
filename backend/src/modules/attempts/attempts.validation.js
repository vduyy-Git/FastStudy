import { z } from 'zod';

const uuidSchema = z.string().uuid('ID phải là UUID hợp lệ');

export const startAttemptSchema = {
  body: z.object({
    examSetId: uuidSchema,
    mode: z.enum(['practice', 'exam'], {
      errorMap: () => ({ message: 'mode phải là practice hoặc exam' }),
    }),
  }),
};

export const attemptIdParamSchema = {
  params: z.object({
    attemptId: uuidSchema,
  }),
};

export const answerQuestionSchema = {
  params: z.object({
    attemptId: uuidSchema,
  }),
  body: z.object({
    questionId: uuidSchema,
    selectedKey: z
      .string()
      .trim()
      .regex(/^[A-Za-z]$/, 'selectedKey phải là 1 ký tự chữ cái (A, B, C, D...)'),
  }),
};

export const wrongQuestionsQuerySchema = {
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};
