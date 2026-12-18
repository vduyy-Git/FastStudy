import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { examSetsService } from './examSets.service.js';

export const examSetsController = {
  list: asyncHandler(async (req, res) => {
    const { items, total } = await examSetsService.listExamSets(req.query, req.user);
    return ApiResponse.paginated(
      items,
      { page: req.query.page, limit: req.query.limit, total },
      'Lấy danh sách kho đề thành công'
    ).send(res);
  }),

  detail: asyncHandler(async (req, res) => {
    const examSet = await examSetsService.getExamSetDetail(req.params.id, req.user);
    return ApiResponse.ok(examSet, 'Lấy chi tiết bộ đề thành công').send(res);
  }),

  extractWord: asyncHandler(async (req, res) => {
    const result = await examSetsService.extractWordText(req.file);
    return ApiResponse.ok(result, 'Đọc nội dung file Word thành công').send(res);
  }),

  import: asyncHandler(async (req, res) => {
    const created = await examSetsService.importExamSet({
      body: req.body,
      file: req.file,
      user: req.user,
    });
    return ApiResponse.created(created, 'Nhập bộ đề trắc nghiệm thành công').send(res);
  }),

  remove: asyncHandler(async (req, res) => {
    await examSetsService.deleteExamSet(req.params.id, req.user);
    return ApiResponse.ok(null, 'Xóa bộ đề thành công').send(res);
  }),
};
