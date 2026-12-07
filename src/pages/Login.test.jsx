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
  beforeEach(() => loginMock.mockReset().mockResolvedValue(undefined));

  it('requires agreement acceptance and passes the remember choice to auth', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Login /></MemoryRouter>);

    const signIn = screen.getByRole('button', { name: /sign in/i });
    expect(signIn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'User Agreement' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Draft for review.');
    await user.click(screen.getByRole('button', { name: 'Close' }));

    await user.type(screen.getByLabelText('Email address'), 'cashier@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('checkbox', { name: /Remember me/ }));
    await user.click(screen.getByRole('checkbox', { name: 'I have read and agree to the' }));
    expect(signIn).toBeEnabled();
    await user.click(signIn);

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('cashier@example.com', 'test-password', true));
  });
});
