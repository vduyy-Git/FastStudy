import { ZodError } from 'zod';
import { AppError, NotFoundException } from '../exceptions/AppError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new NotFoundException(`Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}`));
}

export function errorMiddleware(err, _req, res, _next) {
  // 1. Operational AppError
  if (err instanceof AppError) {
    return ApiResponse.error(err.statusCode, err.errorCode, err.message, err.details).send(res);
  }

  // 2. Zod validation error
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return ApiResponse.error(422, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', details).send(res);
  }

  // 3. Multer upload errors
  if (err?.name === 'MulterError') {
    return ApiResponse.error(400, 'UPLOAD_ERROR', `Lỗi tải file: ${err.message}`).send(res);
  }

  // 4. PostgreSQL constraint errors
  if (err?.code === '23505') {
    return ApiResponse.error(409, 'DUPLICATE_ENTRY', 'Dữ liệu bị trùng lặp trong hệ thống', err.detail).send(res);
  }
  if (err?.code === '23503') {
    return ApiResponse.error(400, 'FOREIGN_KEY_VIOLATION', 'Dữ liệu tham chiếu không tồn tại', err.detail).send(res);
  }
  if (err?.code === '22P02') {
    return ApiResponse.error(400, 'INVALID_INPUT_SYNTAX', 'Định dạng mã định danh (UUID) hoặc dữ liệu không hợp lệ').send(
      res
    );
  }

  // 5. Unexpected errors
  console.error('Unhandled error:', err);
  const details = env.nodeEnv === 'development' ? err.message : null;
  return ApiResponse.error(500, 'INTERNAL_SERVER_ERROR', 'Lỗi hệ thống, vui lòng thử lại sau', details).send(res);
}
