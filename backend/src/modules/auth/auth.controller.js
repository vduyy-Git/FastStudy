import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authService } from './auth.service.js';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    return ApiResponse.created(result, 'Đăng ký tài khoản thành công').send(res);
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    return ApiResponse.ok(result, 'Đăng nhập thành công').send(res);
  }),

  loginGoogle: asyncHandler(async (req, res) => {
    const result = await authService.loginWithGoogle(req.body);
    return ApiResponse.ok(result, 'Đăng nhập bằng Google thành công').send(res);
  }),

  me: asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user.id);
    return ApiResponse.ok(user, 'Lấy thông tin tài khoản thành công').send(res);
  }),

  createGuest: asyncHandler(async (_req, res) => {
    const guest = await authService.createGuestSession();
    return ApiResponse.created(guest, 'Tạo phiên làm bài khách thành công').send(res);
  }),
};
