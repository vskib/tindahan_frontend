import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));
vi.mock('../auth/AuthContext.jsx', () => ({
  useAuth: () => ({ status: 'anon', message: null, login: loginMock }),
}));

import Login from './Login.jsx';

describe('Login', () => {
  beforeEach(() => {
    loginMock.mockReset().mockResolvedValue(undefined);
    window.localStorage.clear();
  });

  it('signs in without an agreement and remembers the account for next time', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<MemoryRouter><Login /></MemoryRouter>);
    expect(screen.queryByText(/User Agreement/)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'cashier@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('checkbox', { name: /Remember me/ }));
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('cashier@example.com', 'test-password', true));
    expect(window.localStorage.getItem('tindahan.lastAccount')).toBe('cashier@example.com');

    unmount();
    render(<MemoryRouter><Login /></MemoryRouter>);
    expect(screen.getByLabelText('Email')).toHaveValue('cashier@example.com');
    expect(screen.getByRole('checkbox', { name: /Remember me/ })).toBeChecked();
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('test-password');
  });

  it('gives the password to the browser to save only when Remember me is ticked', async () => {
    const store = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('PasswordCredential', class { constructor(data) { Object.assign(this, data); } });
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { store } });
    window.localStorage.setItem('tindahan.lastAccount', 'old@example.com');
    const user = userEvent.setup();
    const signIn = async (remember) => {
      const { unmount } = render(<MemoryRouter><Login /></MemoryRouter>);
      await user.clear(screen.getByLabelText('Email'));
      await user.type(screen.getByLabelText('Email'), 'owner@example.com');
      await user.type(screen.getByLabelText('Password'), 'test-password');
      const box = screen.getByRole('checkbox', { name: /Remember me/ });
      if (box.checked !== remember) await user.click(box);
      await user.click(screen.getByRole('button', { name: 'Sign in' }));
      await waitFor(() => expect(loginMock).toHaveBeenLastCalledWith('owner@example.com', 'test-password', remember));
      unmount();
    };

    await signIn(false);
    expect(store).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('tindahan.lastAccount')).toBeNull();

    await signIn(true);
    expect(store).toHaveBeenCalledWith(expect.objectContaining({ id: 'owner@example.com', password: 'test-password' }));
    vi.unstubAllGlobals();
    delete navigator.credentials;
  });
});
