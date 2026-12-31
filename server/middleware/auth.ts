import 'dotenv/config';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma/client';

export interface AuthUser {
  id: string;
  email: string;
}

// No fallback: a default secret in the repo would let anyone forge a login.
const JWT_SECRET = process.env.JWT_SECRET as string;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not set. Add it to server/.env before starting the server.');
}

export const signToken = (user: AuthUser) =>
  jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);

// A login is good when its signature is right, its account still exists,
// and it was made after the password was last reset.
export const verifyToken = async (token: unknown): Promise<AuthUser | null> => {
  if (typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.id !== 'string') return null;
    const account = await prisma.user.findUnique({ where: { id: payload.id }, select: { passwordChangedAt: true } });
    if (!account) return null;
    // Token times are whole seconds, so the reset time is rounded down to match
    if (account.passwordChangedAt && (payload.iat ?? 0) < Math.floor(account.passwordChangedAt.getTime() / 1000)) return null;
    return { id: payload.id, email: payload.email };
  } catch {
    return null;
  }
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  const user = scheme === 'Bearer' ? await verifyToken(token) : null;
  if (!user) return res.status(401).json({ error: 'Please sign in' });
  res.locals.user = user;
  next();
};

export const currentUser = (res: Response): AuthUser => res.locals.user;

// True when the user owns the project or has been invited to it.
export const canAccessProject = async (projectId: unknown, userId: string) => {
  if (typeof projectId !== 'string') return false;
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      OR: [{ ownerId: userId }, { members: { some: { userId } } }]
    },
    select: { id: true }
  });
  return project !== null;
};
