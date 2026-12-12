// Is the store's server reachable? The browser's own "online" only means Wi-Fi or data is switched on,
// so failed requests count too, and a small ping finds out when the connection is back.
import { DEMO } from '../demo/mode.js';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const PING_MS = 10_000;

let offline = !DEMO && typeof navigator !== 'undefined' && navigator.onLine === false;
let timer = null;
const listeners = new Set();

export const isOffline = () => offline;
export const subscribeConnection = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

export function setOffline(value) {
  if (value && !timer) timer = setInterval(checkConnection, PING_MS);
  if (!value) { clearInterval(timer); timer = null; }
  if (offline === value) return;
  offline = value;
  listeners.forEach((listener) => listener());
}

export async function checkConnection() {
  if (DEMO) return;   // the demo never contacts the server
  const ctrl = new AbortController();
  const limit = setTimeout(() => ctrl.abort(), 8000);
  try {
    await fetch(`${BASE}/api/health`, { cache: 'no-store', signal: ctrl.signal });
    setOffline(false);
  } catch { setOffline(true); } finally { clearTimeout(limit); }
}

if (!DEMO && typeof window !== 'undefined') {
  window.addEventListener('offline', () => setOffline(true));
  window.addEventListener('online', checkConnection);
  if (offline) setOffline(true);   // starts the ping
}
