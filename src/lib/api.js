import { DEMO, DEMO_MESSAGE } from '../demo/mode.js';
import { checkConnection, isOffline, setOffline, subscribeConnection } from './connection.js';
import { noConnection } from './messages.js';
import { storedSession, supabase } from './supabase.js';

export class ApiError extends Error {
  constructor(status, code, message, fields = []) {
    super(message);
    this.status = status;     // 0 = could not reach the server (or timed out)
    this.code = code;
    this.fields = fields;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;
const unreachable = () => new ApiError(0, 'NETWORK', noConnection());

async function demoApi(path, method) {
  if (method !== 'GET') throw new ApiError(403, 'DEMO', DEMO_MESSAGE);
  const { demoGet } = await import('../demo/data.js');   // only people who open the demo download it
  const answer = demoGet(path, DEMO);
  if (!answer) throw new ApiError(404, 'NOT_FOUND', 'Not found in this demo.');
  return structuredClone(answer);
}

export async function api(path, { method = 'GET', body, timeout = TIMEOUT_MS } = {}) {
  if (DEMO) return demoApi(path, method);
  if (isOffline()) {          // already known: answer at once instead of making a customer wait
    checkConnection();
    throw unreachable();
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const timedOut = new Promise((_, reject) => { ctrl.signal.addEventListener('abort', () => reject(unreachable())); });
  let res;
  try {
    // Renewing a sign-in without internet can take half a minute, so stop waiting once the connection is known to be gone.
    let stopWatching;
    const wentOffline = new Promise((_, reject) => { stopWatching = subscribeConnection(() => { if (isOffline()) reject(unreachable()); }); });
    const { data } = await Promise.race([supabase.auth.getSession(), timedOut, wentOffline]).finally(stopWatching);
    // Signed in, but the sign-in could not be renewed. Asking without it would look like an ended session.
    if (!data.session && storedSession()) throw unreachable();
    const headers = { Accept: 'application/json' };
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      res = await fetch(BASE + path, { method, headers, signal: ctrl.signal, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      setOffline(true);
      setTimeout(checkConnection, 1500);   // one lost request is often just a blip
      throw unreachable();
    }
  } finally {
    clearTimeout(timer);
    timedOut.catch(() => {});
  }
  let json = null;
  try { json = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) {
    const e = json?.error ?? {};
    if (res.status === 401) onUnauthorized();
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? 'Something went wrong on our side. Wait a minute, then try again.', e.fields ?? []);
  }
  return json;
}
