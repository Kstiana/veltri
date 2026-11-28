import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void>;

export function route(methods: string | string[], handler: Handler) {
  const allowed = Array.isArray(methods) ? methods : [methods];
  return async function handle(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const method = req.method ?? '';
      if (!allowed.includes(method)) {
        res.setHeader('Allow', allowed.join(', '));
        throw new HttpError(405, 'Method not allowed.', 'method_not_allowed');
      }
      if (method !== 'GET' && method !== 'HEAD') {
        const type = String(req.headers['content-type'] ?? '');
        if (!type.includes('application/json')) throw new HttpError(415, 'Send the request as JSON.', 'unsupported_media_type');
      }
      await handler(req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: { message: error.message, code: error.code } });
        return;
      }
      if (error instanceof ZodError) {
        res.status(400).json({ error: { message: error.issues[0]?.message ?? 'The request is not valid.', code: 'invalid_input' } });
        return;
      }
      console.error('Unhandled API error:', error instanceof Error ? error.message : 'unknown');
      res.status(500).json({ error: { message: 'Something went wrong on our side. Try again.', code: 'internal' } });
    }
  };
}
