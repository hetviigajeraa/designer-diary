import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

/** Service-role client. Bypasses RLS, so every route using it must authorise the caller itself. */
export const db = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
