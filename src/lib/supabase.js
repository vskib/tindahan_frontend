import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configError = !url || !anonKey || !import.meta.env.VITE_API_URL
  ? 'Missing VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY or VITE_API_URL. See frontend/.env.example.'
  : null;

// Store records use the Express API; Supabase Auth and owner-authorized product image storage use this browser client.
export const supabase = configError ? null : createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
