import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { flashcardsService } from './flashcards.service.js';

export const flashcardsController = {
  getBatch: asyncHandler(async (req, res) => {
    const { category, level } = req.query;
    const result = await flashcardsService.getBatch({
      userId: req.user?.id || null,
      category,
      level,
    });
    return ApiResponse.ok(result, 'Lấy danh sách flashcard thành công').send(res);
  }),

  recordProgress: asyncHandler(async (req, res) => {
    const { flashcardId, remembered } = req.body;
    const result = await flashcardsService.recordProgress({
      userId: req.user.id,
      flashcardId,
      remembered,
    });
    return ApiResponse.ok(result, 'Cập nhật tiến độ flashcard thành công').send(res);
  }),

  getReviewSummary: asyncHandler(async (req, res) => {
    const summary = await flashcardsService.getReviewSummary(req.user.id);
    return ApiResponse.ok(summary, 'Lấy thống kê ôn tập thành công').send(res);
  }),

  getReviewCards: asyncHandler(async (req, res) => {
    const { category } = req.query;
    const result = await flashcardsService.getReviewCards(req.user.id, category);
    return ApiResponse.ok(result, 'Lấy danh sách thẻ ôn tập thành công').send(res);
  }),

  reviewCard: asyncHandler(async (req, res) => {
    const { flashcardId } = req.params;
    const { remembered } = req.body;
    const result = await flashcardsService.reviewCard({
      userId: req.user.id,
      flashcardId,
      remembered,
    });
    return ApiResponse.ok(result, 'Cập nhật trạng thái ôn tập thành công').send(res);
  }),
};
