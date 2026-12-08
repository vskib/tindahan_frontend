import { createClient } from '@supabase/supabase-js';
import { createAuthStorage } from './authStorage.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configError = !url || !anonKey || !import.meta.env.VITE_API_URL
  ? 'Wala ang VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY o VITE_API_URL. Tingnan ang frontend/.env.example.'
  : null;

const authStorage = createAuthStorage(window.localStorage, window.sessionStorage);
export const setRememberSession = (value) => authStorage.setRememberSession(value);

// Store records use the Express API; Supabase Auth and owner-authorized product image storage use this browser client.
export const supabase = configError ? null : createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: authStorage },
});
