import { todayYmd } from './format.js';

// The order being made, one for each person on this device. It is forgotten the next day.
const keyFor = (profileId) => `tindahan.order:${profileId}`;
const validLine = (line) => typeof line?.product_id === 'string' && typeof line.name === 'string'
  && Number.isInteger(line.qty) && line.qty > 0 && Number.isInteger(line.price_centavos);

export function readDraft(profileId) {
  try {
    const draft = JSON.parse(window.localStorage.getItem(keyFor(profileId)));
    return draft?.day === todayYmd() && Array.isArray(draft.cart) && draft.cart.length && draft.cart.every(validLine) ? draft : null;
  } catch { return null; }
}
export function saveDraft(profileId, order) {
  if (!profileId) return;
  try { window.localStorage.setItem(keyFor(profileId), JSON.stringify({ ...order, day: todayYmd() })); } catch { /* the order is still on the screen */ }
}
export const clearDraft = (profileId) => { try { window.localStorage.removeItem(keyFor(profileId)); } catch { /* nothing was kept */ } };
