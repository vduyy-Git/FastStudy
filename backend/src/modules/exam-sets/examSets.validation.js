import { z } from 'zod';

const uuidSchema = z.string().uuid('ID phải là UUID hợp lệ');

const booleanish = z.preprocess((val) => {
  if (typeof val === 'string') return val === 'true' || val === '1';
  return val;
}, z.boolean());

const tagsField = z.preprocess((val) => {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string()));

export const listExamSetsSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    search: z.string().trim().optional(),
    tag: z.string().trim().optional(),
  }),
};

export const examSetIdParamSchema = {
  params: z.object({
    id: uuidSchema,
  }),
};

export const importExamSetSchema = {
  body: z.object({
    title: z.string().min(2, 'Tiêu đề bộ đề tối thiểu 2 ký tự').max(200),
    description: z.string().max(1000).optional(),
    tags: tagsField.default([]),
    defaultDurationMinutes: z.coerce.number().int().min(1).max(300).default(45),
    isPublic: booleanish.default(false),
    shuffleQuestions: booleanish.default(false),
    shuffleOptions: booleanish.default(false),
    rawQuestionsText: z.string().optional(),
    rawAnswersText: z.string().optional(),
  }),
};
