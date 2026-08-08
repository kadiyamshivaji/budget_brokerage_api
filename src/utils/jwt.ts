import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  userId: string;
  username: string;
  isRequestor: boolean;
  isBidder: boolean;
  isAdmin: boolean;
}

/**
 * Sign an access token (short-lived).
 */
export function signAccessToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as any,
  };
  return jwt.sign(payload as object, env.JWT_SECRET, options);
}

/**
 * Sign a refresh token (long-lived).
 */
export function signRefreshToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as any,
  };
  return jwt.sign(payload as object, env.JWT_REFRESH_SECRET, options);
}

/**
 * Verify an access token and return the decoded payload.
 */
export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as unknown as JwtPayload;
}

/**
 * Verify a refresh token and return the decoded payload.
 */
export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as unknown as JwtPayload;
}
