import { HttpError } from './http.js';
import { adminClient } from './supabase.js';

export async function enforceRateLimit(key: string, limit: number, windowSeconds: number): Promise<void> {
  const { data, error } = await adminClient().rpc('check_rate_limit', {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error('Rate limit check failed:', error.message);
    throw new HttpError(503, 'The service is busy. Try again in a moment.', 'rate_limit_unavailable');
  }
  if (data === false) throw new HttpError(429, 'Too many requests. Try again later.', 'rate_limited');
}
