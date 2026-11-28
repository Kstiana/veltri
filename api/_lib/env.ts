import { HttpError } from './http.js';

export function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing environment variable: ${name}`);
    throw new HttpError(500, 'The server is not configured correctly.', 'misconfigured');
  }
  return value;
}

export function supabaseUrl(): string {
  const value = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  if (!value) {
    console.error('Missing environment variable: SUPABASE_URL');
    throw new HttpError(500, 'The server is not configured correctly.', 'misconfigured');
  }
  return value;
}

export function supabasePublishableKey(): string {
  const value = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!value) {
    console.error('Missing environment variable: SUPABASE_PUBLISHABLE_KEY');
    throw new HttpError(500, 'The server is not configured correctly.', 'misconfigured');
  }
  return value;
}

export function appBaseUrl(): string {
  return required('APP_BASE_URL').replace(/\/+$/, '');
}
