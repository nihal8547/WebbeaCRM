import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';

export interface AuthRequest extends Request {
  user?: { id: number; email: string; roleId: number; roleName: string };
}

type Action = 'view' | 'create' | 'edit' | 'delete';

interface UserContext {
  isActive: boolean;
  roleId: number;
  roleName: string;
  permissions: Set<string>;
  loadedAt: number;
}

// Short-lived cache so we read role/permissions fresh from the DB (role edits and
// user deactivation take effect within seconds) without a query on every request.
const CACHE_TTL_MS = 15_000;
const ctxCache = new Map<number, UserContext>();

export function clearAuthCache(userId?: number) {
  if (userId === undefined) ctxCache.clear();
  else ctxCache.delete(userId);
}

async function loadContext(userId: number): Promise<UserContext | null> {
  const cached = ctxCache.get(userId);
  if (cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) return cached;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  if (!user) {
    ctxCache.delete(userId);
    return null;
  }
  const ctx: UserContext = {
    isActive: user.isActive,
    roleId: user.roleId,
    roleName: user.role.name,
    permissions: new Set(user.role.permissions.map((rp) => `${rp.permission.module}:${rp.permission.action}`)),
    loadedAt: Date.now(),
  };
  ctxCache.set(userId, ctx);
  return ctx;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  let decoded: any;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET!);
  } catch {
    return res.status(401).json({ message: 'Invalid token' });
  }

  try {
    const ctx = await loadContext(decoded.id);
    if (!ctx || !ctx.isActive) return res.status(401).json({ message: 'Account disabled or not found' });
    // Always trust the DB role over what is baked into the token
    req.user = { id: decoded.id, email: decoded.email, roleId: ctx.roleId, roleName: ctx.roleName };
    next();
  } catch (err) {
    next(err);
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.roleName)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
};

const METHOD_ACTION: Record<string, Action> = {
  GET: 'view',
  HEAD: 'view',
  POST: 'create',
  PUT: 'edit',
  PATCH: 'edit',
  DELETE: 'delete',
};

/**
 * Enforce the role's module permission on the server (the frontend only hides links).
 * Action is derived from the HTTP method unless given explicitly. Admin always passes.
 */
export const requirePermission = (module: string, fixedAction?: Action) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
      if (req.user.roleName === 'admin') return next();

      const action = fixedAction ?? METHOD_ACTION[req.method] ?? 'view';
      const ctx = await loadContext(req.user.id);
      if (!ctx || !ctx.permissions.has(`${module}:${action}`)) {
        return res.status(403).json({ message: `Access denied: you need ${module}:${action} permission` });
      }
      next();
    } catch (err) {
      next(err);
    }
  };
};

/** Same as requirePermission but passes if the user holds ANY of the given module:view permissions. Used for shared lookup endpoints. */
export const requireAnyView = (...modules: string[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
      if (req.user.roleName === 'admin') return next();
      const ctx = await loadContext(req.user.id);
      if (ctx && modules.some((m) => ctx.permissions.has(`${m}:view`))) return next();
      return res.status(403).json({ message: 'Access denied' });
    } catch (err) {
      next(err);
    }
  };
};
