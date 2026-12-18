import { z } from 'zod';

export const registerSchema = {
  body: z.object({
    email: z.string().email('Email không hợp lệ'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    fullName: z.string().min(2, 'Họ tên tối thiểu 2 ký tự').max(100),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().email('Email không hợp lệ'),
    password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
  }),
};

export const googleLoginSchema = {
  body: z.object({
    idToken: z.string().min(10, 'Thiếu Google ID token'),
  }),
};
