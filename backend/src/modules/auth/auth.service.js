import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ConflictException, NotFoundException, UnauthorizedException } from '../../exceptions/AppError.js';
import { authRepository } from './auth.repository.js';

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export const authService = {
  async register({ email, password, fullName }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await authRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException('Email này đã được sử dụng', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await authRepository.createUser({
      email: normalizedEmail,
      passwordHash,
      fullName: fullName.trim(),
    });

    return {
      user,
      accessToken: signToken(user),
    };
  },

  async login({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await authRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác', 'INVALID_CREDENTIALS');
    }

    if (!user.password_hash) {
      throw new UnauthorizedException(
        'Tài khoản này được tạo qua Google, vui lòng chọn Đăng nhập bằng Google',
        'GOOGLE_ACCOUNT_ONLY'
      );
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác', 'INVALID_CREDENTIALS');
    }

    const safeUser = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      auth_provider: user.auth_provider,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
    };

    return {
      user: safeUser,
      accessToken: signToken(safeUser),
    };
  },

  async loginWithGoogle({ idToken }) {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!verifyRes.ok) {
      throw new UnauthorizedException('Google ID token không hợp lệ hoặc đã hết hạn', 'INVALID_GOOGLE_TOKEN');
    }

    const payload = await verifyRes.json();
    if (env.googleClientId && payload.aud !== env.googleClientId) {
      throw new UnauthorizedException('Google Client ID không khớp với cấu hình hệ thống', 'INVALID_GOOGLE_AUD');
    }
    if (!payload.email || payload.email_verified !== 'true') {
      throw new UnauthorizedException('Email Google chưa được xác thực', 'UNVERIFIED_GOOGLE_EMAIL');
    }

    const email = payload.email.trim().toLowerCase();
    const googleId = payload.sub;
    const fullName = payload.name || email.split('@')[0];
    const avatarUrl = payload.picture || null;

    let user = await authRepository.findByGoogleId(googleId);
    if (!user) {
      const existingByEmail = await authRepository.findByEmail(email);
      if (existingByEmail) {
        user = await authRepository.linkGoogleAccount(existingByEmail.id, { googleId, avatarUrl });
      } else {
        user = await authRepository.createGoogleUser({ email, fullName, googleId, avatarUrl });
      }
    }

    return {
      user,
      accessToken: signToken(user),
    };
  },

  async getProfile(userId) {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }
    return user;
  },

  async createGuestSession() {
    const sessionToken = crypto.randomBytes(24).toString('hex');
    return authRepository.createGuestSession(sessionToken);
  },
};
