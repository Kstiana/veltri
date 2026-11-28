import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { required, supabasePublishableKey, supabaseUrl } from './env.js';

let admin: SupabaseClient | null = null;

export function adminClient(): SupabaseClient {
  if (!admin) {
    admin = createClient(supabaseUrl(), required('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

export function userClient(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl(), supabasePublishableKey(), {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
