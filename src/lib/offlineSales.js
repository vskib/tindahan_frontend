import { api } from './api.js';
import { applyOfflineSale } from './offlineCatalog.js';

// Sales made without internet wait here until they are uploaded. Each sale has its own storage entry, so two open
// tabs can never overwrite each other's sales. The server saves a sale once, however often it is sent.
const PREFIX = 'tindahan.offline-sale:';
const listeners = new Set();
let snapshot = null;
let running = null;

const changed = () => { snapshot = null; listeners.forEach((listener) => listener()); };
export const subscribeSales = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
if (typeof window !== 'undefined') window.addEventListener('storage', (event) => { if (!event.key || event.key.startsWith(PREFIX)) changed(); });

/** Every sale waiting on this device, oldest first. */
export function pendingSales() {
  if (snapshot) return snapshot;
  const found = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key.startsWith(PREFIX)) continue;
    try { found.push(JSON.parse(window.localStorage.getItem(key))); } catch { /* not one of ours */ }
  }
  snapshot = found.sort((a, b) => a.sold_at.localeCompare(b.sold_at));
  return snapshot;
}

/** Saves a finished checkout on this device. Throws when the device refuses to store it. */
export function saveOfflineSale({ key, cart, cash, paymentMethod, customerId, soldAt }, { profile, customer }) {
  const total = cart.reduce((sum, line) => sum + line.price_centavos * line.qty, 0);
  const sale = {
    key, cashier_id: profile.id, cashier_name: profile.full_name, sold_at: soldAt ?? new Date().toISOString(),
    items: cart.map((line) => ({
      product_id: line.custom ? null : line.product_id, name: line.name,
      unit_price_centavos: line.price_centavos, qty: line.qty, units_per_sale: line.units_per_sale ?? 1,
    })),
    cash_received_centavos: cash, payment_method: paymentMethod, customer_id: customerId, error: null,
  };
  sale.receipt = {
    txn_no: 'Given after upload', created_at: sale.sold_at, cashier_name: profile.full_name, store_name: profile.store_name,
    total_centavos: total, cash_received_centavos: cash, change_centavos: cash - total,
    payment_method: paymentMethod, customer_name: customer?.name ?? null, offline: true,
    items: sale.items.map((item) => ({
      product_id: item.product_id, product_name: item.name, qty: item.qty, unit_price_centavos: item.unit_price_centavos,
      line_total_centavos: item.unit_price_centavos * item.qty, sale_unit: item.units_per_sale > 1 ? 'pack' : 'piece', units_per_sale: item.units_per_sale,
    })),
  };
  const isNew = window.localStorage.getItem(PREFIX + key) === null;
  window.localStorage.setItem(PREFIX + key, JSON.stringify(sale));
  navigator.storage?.persist?.().catch(() => {});   // asks the browser not to clear this when space runs low
  if (isNew) applyOfflineSale(sale);
  changed();
  return sale.receipt;
}

export function removeOfflineSale(key) { window.localStorage.removeItem(PREFIX + key); changed(); }

async function upload(cashierId, retryRefused) {
  let uploaded = 0;
  for (const sale of pendingSales().filter((row) => row.cashier_id === cashierId && (retryRefused || !row.error))) {
    try {
      const { key, sold_at, items, cash_received_centavos, payment_method, customer_id } = sale;
      await api('/api/checkout/offline', { method: 'POST', body: {
        idempotency_key: key, sold_at, items, cash_received_centavos, payment_method, customer_id,
      } });
      removeOfflineSale(key);
      uploaded += 1;
    } catch (error) {
      // Only a clear "no" about this sale needs a person. No internet, a busy server or an ended sign-in: try again later.
      if (![400, 404, 409, 422].includes(error.status)) break;
      window.localStorage.setItem(PREFIX + sale.key, JSON.stringify({ ...sale, error: error.message }));
      changed();
    }
  }
  if (uploaded) {
    window.dispatchEvent(new Event('offline-sales-uploaded'));
    window.dispatchEvent(new Event('cash-drawer-update'));
  }
  return uploaded;
}

/** Uploads this person's waiting sales, one at a time. */
export function uploadOfflineSales(cashierId, { retryRefused = false } = {}) {
  running ??= upload(cashierId, retryRefused).finally(() => { running = null; });
  return running;
}
