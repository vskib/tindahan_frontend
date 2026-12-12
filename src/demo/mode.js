// The public demo opens at /?demo=owner or /?demo=cashier. It shows made-up data from data.js, and api.js never contacts
// the server while it is on. This file must be the FIRST import of main.jsx: it runs before anything reads the saved sign-in.
export const DEMO_PEOPLE = {
  owner: { id: 'demo-owner', full_name: 'Rosa Santos', role: 'owner', store_name: 'Sample Store', email: 'owner@sample-store.example' },
  cashier: { id: 'demo-jenny', full_name: 'Jenny Cruz', role: 'cashier', store_name: 'Sample Store', email: 'jenny@sample-store.example' },
};
export const DEMO_MESSAGE = 'This is only a demo, so nothing was saved.';
export const demoLink = (role) => `/?demo=${role}`;

const asked = new URLSearchParams(window.location.search).get('demo');
export const DEMO = Object.hasOwn(DEMO_PEOPLE, asked ?? '') ? asked : null;

/** Kept in memory only, and gone when the page closes. */
function memoryStorage() {
  const items = new Map();
  return {
    get length() { return items.size; },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(String(key)) ?? null,
    setItem: (key, value) => { items.set(String(key), String(value)); },
    removeItem: (key) => { items.delete(String(key)); },
    clear: () => items.clear(),
  };
}

// On a device that is also used in a real store, the demo must not see or change that store's sign-in, orders or waiting sales.
if (DEMO) {
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, value: memoryStorage() });
}
