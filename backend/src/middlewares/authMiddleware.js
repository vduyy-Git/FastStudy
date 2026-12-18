import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenException, UnauthorizedException } from '../exceptions/AppError.js';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export function requireAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(new UnauthorizedException('Vui lòng cung cấp Bearer token để xác thực'));
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    return next();
  } catch {
    return next(new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn'));
  }
}

export function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
    } catch {
      return next(new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn'));
    }
  }

  const guestToken = req.headers['x-guest-token'];
  if (typeof guestToken === 'string' && guestToken.trim()) {
    req.guestToken = guestToken.trim();
  }
  return next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedException());
    }
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenException());
    }
    return next();
  };
}
