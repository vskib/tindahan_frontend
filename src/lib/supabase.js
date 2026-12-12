import { createClient } from '@supabase/supabase-js';
import { createAuthStorage } from './authStorage.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configError = !url || !anonKey || !import.meta.env.VITE_API_URL
  ? 'Missing VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, or VITE_API_URL. See frontend/.env.example.'
  : null;

const authStorage = createAuthStorage(window.localStorage, window.sessionStorage);
export const setRememberSession = (value) => authStorage.setRememberSession(value);

// Same name Supabase uses by default, written out because the app also reads the saved sign-in without internet.
const SESSION_KEY = configError ? '' : `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

/** The sign-in saved on this device, even when it needs internet to be renewed. Null after signing out. */
export function storedSession() {
  try {
    const session = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? window.sessionStorage.getItem(SESSION_KEY));
    return session?.user?.id ? session : null;
  } catch { return null; }
}
export const clearStoredSession = () => authStorage.removeItem(SESSION_KEY);

// Store records use the Express API; Supabase Auth and owner-authorized product image storage use this browser client.
export const supabase = configError ? null : createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: authStorage, storageKey: SESSION_KEY },
});
