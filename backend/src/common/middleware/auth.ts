import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { Errors } from '../errors/app-error';

export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  rollOrEmployeeId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      rollOrEmployeeId: user.rollOrEmployeeId,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  );
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(Errors.unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    if (!payload.sub || !payload.role) {
      next(Errors.unauthorized('Invalid access token payload'));
      return;
    }
    req.user = {
      id: String(payload.sub),
      email: String(payload.email ?? ''),
      role: payload.role as UserRole,
      fullName: String(payload.fullName ?? ''),
      rollOrEmployeeId: String(payload.rollOrEmployeeId ?? ''),
    };
    next();
  } catch {
    next(Errors.unauthorized('Access token is invalid or expired'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(Errors.unauthorized());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(Errors.forbidden(`Required role: ${allowedRoles.join(' or ')}`));
      return;
    }
    next();
  };
}
