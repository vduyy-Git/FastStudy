import { z } from 'zod';

const categoryEnum = z.enum(['kanji', 'vocab', 'grammar'], {
  errorMap: () => ({ message: 'Mục học phải là kanji, vocab hoặc grammar' }),
});

const levelEnum = z.enum(['basic', 'n5', 'n4', 'n3', 'n2', 'n1'], {
  errorMap: () => ({ message: 'Cấp độ phải là basic, n5, n4, n3, n2 hoặc n1' }),
});

const uuidSchema = z.string().uuid('flashcardId phải là UUID hợp lệ');

export const getBatchSchema = {
  query: z.object({
    category: categoryEnum,
    level: levelEnum,
  }),
};

export const recordProgressSchema = {
  body: z.object({
    flashcardId: uuidSchema,
    remembered: z.boolean(),
  }),
};

export const getReviewSchema = {
  query: z.object({
    category: categoryEnum,
  }),
};

export const reviewCardSchema = {
  params: z.object({
    flashcardId: uuidSchema,
  }),
  body: z.object({
    remembered: z.boolean(),
  }),
};
