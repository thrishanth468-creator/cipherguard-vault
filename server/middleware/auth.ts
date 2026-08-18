import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db, UserDoc } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'cipherguard_jwt_super_secret_key_change_in_production_2026';

export interface AuthenticatedRequest extends Request {
  user?: UserDoc;
  userId?: string;
  userKeyHash?: string;
}

// Simple in-memory sliding window rate limiter for brute-force protection
interface RateLimitEntry {
  count: number;
  resetTime: number;
}
const rateLimitMap = new Map<string, RateLimitEntry>();

export function authRateLimiter(maxAttempts = 15, windowMs = 60 * 1000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `rl_${ip}_${req.path}`;
    const now = Date.now();

    const record = rateLimitMap.get(key);
    if (!record || now > record.resetTime) {
      rateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxAttempts) {
      const waitSeconds = Math.ceil((record.resetTime - now) / 1000);
      return res.status(429).json({
        error: `Too many attempts. Rate limit exceeded. Please try again in ${waitSeconds} seconds.`,
      });
    }

    record.count++;
    next();
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required. Please log in.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; userKeyHash: string };
    const user = db.findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User session expired or user no longer exists.' });
    }

    req.user = user;
    req.userId = user.id;
    // userKeyHash is used as the cryptographic key for user's vault items
    req.userKeyHash = decoded.userKeyHash || user.passwordHash;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function generateToken(user: UserDoc, userKeyHash: string): string {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      name: user.name,
      userKeyHash,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}
