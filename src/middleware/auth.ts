import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface DbUserContext {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  roleId: number;
  roleName: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserContext;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;

    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email || '',
      decoded.name || ''
    );

    if (!dbUser || !dbUser.isActive) {
      return res.status(403).json({ error: 'Account is inactive or unavailable.' });
    }

    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next();
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email || '',
      decoded.name || ''
    );
    if (dbUser && dbUser.isActive) {
      req.dbUser = dbUser;
    }
  } catch {
    // Guest fallback when token is invalid/expired on optional routes
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.dbUser.roleName !== 'admin' && req.dbUser.roleName !== 'super_admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
};
