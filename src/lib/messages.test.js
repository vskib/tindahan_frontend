import { afterEach, expect, it, vi } from 'vitest';
import { noConnection, passwordProblem, SIGN_IN_NEEDS_INTERNET } from './messages.js';

afterEach(() => vi.restoreAllMocks());

it('tells no internet apart from a store that cannot be reached', () => {
  const online = vi.spyOn(navigator, 'onLine', 'get');
  online.mockReturnValue(false);
  expect(noConnection()).toMatch(/^No internet\./);
  online.mockReturnValue(true);
  expect(noConnection()).toMatch(/cannot connect right now/);
});

it('explains why a password was not accepted, without technical words', () => {
  const texts = [{ name: 'AuthRetryableFetchError' }, { code: 'same_password' }, { code: 'weak_password' }, { message: 'JWT session_id claim missing' }].map(passwordProblem);
  expect(new Set(texts).size).toBe(4);
  expect([...texts, SIGN_IN_NEEDS_INTERNET].join(' ')).not.toMatch(/server|session|JWT|request|valid/i);
});
