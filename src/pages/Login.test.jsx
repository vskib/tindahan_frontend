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

    await user.type(screen.getByLabelText('Email address'), 'cashier@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('checkbox', { name: /Remember me/ }));
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('cashier@example.com', 'test-password', true));
    expect(window.localStorage.getItem('tindahan.lastAccount')).toBe('cashier@example.com');

    unmount();
    render(<MemoryRouter><Login /></MemoryRouter>);
    expect(screen.getByLabelText('Email address')).toHaveValue('cashier@example.com');
  });
});
