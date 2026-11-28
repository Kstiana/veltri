import type { VercelRequest } from '@vercel/node';
import { HttpError } from './http.js';
import { adminClient } from './supabase.js';

export interface AuthedUser {
  id: string;
  email: string;
}

export async function requireUser(req: VercelRequest): Promise<{ user: AuthedUser; token: string }> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) throw new HttpError(401, 'Sign in to continue.', 'unauthenticated');
  const token = header.slice(7).trim();
  if (!token) throw new HttpError(401, 'Sign in to continue.', 'unauthenticated');
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user || !data.user.email) throw new HttpError(401, 'Your session expired. Sign in again.', 'unauthenticated');
  return { user: { id: data.user.id, email: data.user.email }, token };
}
