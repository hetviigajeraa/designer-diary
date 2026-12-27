import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const isConfigured = Boolean(url && key);
export const phoneOtpEnabled = import.meta.env.VITE_ENABLE_PHONE_OTP === 'true';

const make = (storageKey: string, detectSessionInUrl: boolean): SupabaseClient =>
  createClient(url!, key!, { auth: { storageKey, detectSessionInUrl, persistSession: true, autoRefreshToken: true } });

// Separate sessions: signing in to the admin panel never signs you in to the shop, and vice versa.
// Only created when configured; App renders a setup screen otherwise.
export const supabase = (isConfigured ? make('dd-customer-auth', true) : null) as SupabaseClient;
export const adminSupabase = (isConfigured ? make('dd-admin-auth', false) : null) as SupabaseClient;
