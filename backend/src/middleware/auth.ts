import type { Request, RequestHandler } from 'express';
import { db } from '../lib/supabase.js';
import { ApiError, check } from '../lib/errors.js';

export interface AuthUser { id: string; isAdmin: boolean }
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: AuthUser } }
}

async function authenticate(req: Request): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, '');
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'Your session has expired. Please sign in again.', 'UNAUTHENTICATED');
  // Roles come from the database, never from the token's user-editable metadata
  const roles = check(await db.from('user_roles').select('role').eq('user_id', data.user.id)) as { role: string }[];
  return { id: data.user.id, isAdmin: roles.some((r) => r.role === 'admin') };
}

export const requireCustomer: RequestHandler = async (req, _res, next) => {
  const user = await authenticate(req);
  if (!user) throw new ApiError(401, 'Please sign in.', 'UNAUTHENTICATED');
  if (user.isAdmin) throw new ApiError(403, 'Admin accounts cannot use customer features.', 'FORBIDDEN');
  req.user = user;
  next();
};

/** Guests pass through; signed-in customers are attached. */
export const optionalCustomer: RequestHandler = async (req, _res, next) => {
  const user = await authenticate(req);
  if (user && !user.isAdmin) req.user = user;
  next();
};

export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const user = await authenticate(req);
  if (!user) throw new ApiError(401, 'Please sign in.', 'UNAUTHENTICATED');
  if (!user.isAdmin) throw new ApiError(403, 'Administrator access required.', 'FORBIDDEN');
  req.user = user;
  next();
};
