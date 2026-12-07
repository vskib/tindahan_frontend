import { describe, expect, it } from 'vitest';
import { createAuthStorage } from './authStorage.js';

function makeStore() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

describe('auth session storage', () => {
  it('stores remembered sessions persistently and unchecked sessions for the tab only', async () => {
    const localStore = makeStore();
    const sessionStore = makeStore();
    const storage = createAuthStorage(localStore, sessionStore);

    await storage.setItem('auth-token', 'remembered');
    expect(await storage.getItem('auth-token')).toBe('remembered');
    expect(sessionStore.getItem('auth-token')).toBeNull();

    storage.setRememberSession(false);
    await storage.setItem('auth-token', 'temporary');
    expect(localStore.getItem('auth-token')).toBeNull();
    expect(sessionStore.getItem('auth-token')).toBe('temporary');
    expect(await storage.getItem('auth-token')).toBe('temporary');

    const reopenedStorage = createAuthStorage(localStore, sessionStore);
    expect(await reopenedStorage.getItem('auth-token')).toBe('temporary');
    await reopenedStorage.setItem('auth-token', 'refreshed');
    expect(localStore.getItem('auth-token')).toBeNull();
    expect(sessionStore.getItem('auth-token')).toBe('refreshed');

    await reopenedStorage.removeItem('auth-token');
    expect(await reopenedStorage.getItem('auth-token')).toBeNull();
  });
});
