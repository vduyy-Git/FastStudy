import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { attemptsService } from './attempts.service.js';

export const attemptsController = {
  start: asyncHandler(async (req, res) => {
    const result = await attemptsService.startAttempt({
      examSetId: req.body.examSetId,
      mode: req.body.mode,
      user: req.user,
      guestToken: req.guestToken,
    });
    return ApiResponse.created(result, 'Bắt đầu lượt làm bài thành công').send(res);
  }),

  answer: asyncHandler(async (req, res) => {
    const result = await attemptsService.answerQuestion({
      attemptId: req.params.attemptId,
      questionId: req.body.questionId,
      selectedKey: req.body.selectedKey,
      user: req.user,
      guestToken: req.guestToken,
    });
    return ApiResponse.ok(result, 'Ghi nhận đáp án thành công').send(res);
  }),

  submit: asyncHandler(async (req, res) => {
    const result = await attemptsService.submitAttempt({
      attemptId: req.params.attemptId,
      user: req.user,
      guestToken: req.guestToken,
    });
    return ApiResponse.ok(result, 'Nộp bài và chấm điểm thành công').send(res);
  }),

  detail: asyncHandler(async (req, res) => {
    const result = await attemptsService.getAttemptDetail({
      attemptId: req.params.attemptId,
      user: req.user,
      guestToken: req.guestToken,
    });
    return ApiResponse.ok(result, 'Lấy chi tiết lượt làm bài thành công').send(res);
  }),

  myHistory: asyncHandler(async (req, res) => {
    const history = await attemptsService.getMyExamHistory(req.user.id);
    return ApiResponse.ok(history, 'Lấy lịch sử thi thử thành công').send(res);
  }),

  myWrongQuestions: asyncHandler(async (req, res) => {
    const items = await attemptsService.getMyWrongQuestions(req.user.id, req.query.limit);
    return ApiResponse.ok(items, 'Lấy danh sách câu hay sai thành công').send(res);
  }),
};
