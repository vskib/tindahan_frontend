import { rememberedEmail } from './rememberLogin.js';

const KEY = 'tindahan.cashiers';   // names and emails only, so Forgot password knows the cashier before anyone signs in

export function knownCashiers() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}

const save = (cashiers) => {
  if (!rememberedEmail()) return;   // "Remember me" is off: leave nothing behind on this device
  try { window.localStorage.setItem(KEY, JSON.stringify(cashiers)); } catch { /* the cashier can still type the email */ }
};

/** The owner's full staff list replaces what was saved, so old emails and turned-off accounts go away. */
export const saveStaff = (users) => save(users
  .filter((user) => user.role === 'cashier' && user.is_active && user.email)
  .map(({ id, full_name, email }) => ({ id, full_name, email })));

export const saveCashier = ({ id, full_name }, email) =>
  save([...knownCashiers().filter((cashier) => cashier.id !== id), { id, full_name, email }]);

export const findCashier = (email) => knownCashiers().find((cashier) => cashier.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
