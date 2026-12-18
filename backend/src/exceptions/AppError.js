export class AppError extends Error {
  constructor(message, statusCode = 500, errorCode = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestException extends AppError {
  constructor(message = 'Yêu cầu không hợp lệ', details = null, errorCode = 'BAD_REQUEST') {
    super(message, 400, errorCode, details);
  }
}

export class UnauthorizedException extends AppError {
  constructor(message = 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn', errorCode = 'UNAUTHORIZED') {
    super(message, 401, errorCode);
  }
}

export class ForbiddenException extends AppError {
  constructor(message = 'Bạn không có quyền thực hiện thao tác này', errorCode = 'FORBIDDEN') {
    super(message, 403, errorCode);
  }
}

export class NotFoundException extends AppError {
  constructor(message = 'Không tìm thấy dữ liệu yêu cầu', errorCode = 'NOT_FOUND') {
    super(message, 404, errorCode);
  }
}

export class ConflictException extends AppError {
  constructor(message = 'Dữ liệu đã tồn tại hoặc bị xung đột', errorCode = 'CONFLICT') {
    super(message, 409, errorCode);
  }
}

export class ValidationException extends AppError {
  constructor(message = 'Dữ liệu đầu vào không hợp lệ', details = null, errorCode = 'VALIDATION_ERROR') {
    super(message, 422, errorCode, details);
  }
}

export class InternalServerException extends AppError {
  constructor(message = 'Lỗi hệ thống nội bộ', details = null) {
    super(message, 500, 'INTERNAL_SERVER_ERROR', details);
  }
}
