import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getOrCreateEntitlement, isEmailAdmin } from './store.ts';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
};

// Initializing firebase-admin with only projectId allows verifyIdToken() on any project without requiring IAM roles.
const adminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

export interface AuthedUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authedUser?: AuthedUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'AUTH_REQUIRED',
      message: 'Please sign in to access this feature.',
    });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    res.status(401).json({
      error: 'AUTH_REQUIRED',
      message: 'Missing authentication token.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = decoded.email || '';
    const emailVerified = Boolean(decoded.email_verified);
    const displayName = decoded.name || email.split('@')[0] || 'Creator';
    const isAdmin = isEmailAdmin(email, emailVerified);

    getOrCreateEntitlement({
      uid: decoded.uid,
      email,
      displayName,
      emailVerified,
    });

    req.authedUser = {
      uid: decoded.uid,
      email,
      displayName,
      emailVerified,
      isAdmin,
    };
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid token';
    res.status(401).json({
      error: 'INVALID_TOKEN',
      message: `Authentication failed: ${msg}`,
    });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authedUser) {
    res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authentication required.' });
    return;
  }
  if (!req.authedUser.isAdmin || !req.authedUser.emailVerified) {
    res.status(403).json({
      error: 'ADMIN_REQUIRED',
      message: 'This action requires a verified administrator account.',
    });
    return;
  }
  next();
}
