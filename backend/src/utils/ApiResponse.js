export class ApiResponse {
  constructor({ success, statusCode, message, data = null, meta = null, errors = null, errorCode = null }) {
    this.success = success;
    this.statusCode = statusCode;
    this.message = message;
    if (data !== null) this.data = data;
    if (meta !== null) this.meta = meta;
    if (errors !== null) this.errors = errors;
    if (errorCode !== null) this.errorCode = errorCode;
    this.timestamp = new Date().toISOString();
  }

  static ok(data = null, message = 'Thành công', meta = null) {
    return new ApiResponse({ success: true, statusCode: 200, message, data, meta });
  }

  static created(data = null, message = 'Tạo mới thành công') {
    return new ApiResponse({ success: true, statusCode: 201, message, data });
  }

  static paginated(items, { page, limit, total }, message = 'Thành công') {
    return new ApiResponse({
      success: true,
      statusCode: 200,
      message,
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  }

  static error(statusCode = 500, errorCode = 'INTERNAL_ERROR', message = 'Lỗi hệ thống', errors = null) {
    return new ApiResponse({
      success: false,
      statusCode,
      errorCode,
      message,
      errors,
    });
  }

  send(res) {
    return res.status(this.statusCode).json(this);
  }
}
