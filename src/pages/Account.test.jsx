import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/supabase.js', () => ({ supabase: { auth: { updateUser: vi.fn() } } }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => globalThis.__auth }));
vi.mock('../lib/api.js', () => ({ api: vi.fn(async () => ({ data: [] })) }));

import Account from './Account.jsx';

const setAuth = (role) => {
  globalThis.__auth = {
    profile: { id: 'user-id', role, full_name: 'Store User', store_name: 'Test Store' },
    email: `${role}@example.com`,
    isOwner: role === 'owner',
    logout: vi.fn(),
  };
};

describe('Account permissions', () => {
  it('explains owner access and identifies the signed-in role', () => {
    setAuth('owner');
    render(<MemoryRouter><Account /></MemoryRouter>);
    expect(screen.getByText('Store permissions')).toBeInTheDocument();
    expect(screen.getByText('Manage products and inventory')).toBeInTheDocument();
    expect(screen.getByText('View all sales and store reports')).toBeInTheDocument();
    expect(screen.getByText('Your role')).toBeInTheDocument();
    expect(screen.getByText('Manage cashiers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change password' })).toBeInTheDocument();
  });

  it('explains cashier access without showing owner staff controls', () => {
    setAuth('cashier');
    render(<MemoryRouter><Account /></MemoryRouter>);
    expect(screen.getByText('Process sales and print receipts')).toBeInTheDocument();
    expect(screen.getByText(/^View your own sales history/)).toBeInTheDocument();
    expect(screen.getByText('Your role')).toBeInTheDocument();
    expect(screen.queryByText('Manage cashiers')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change password' })).not.toBeInTheDocument();
    expect(screen.getByText('Need a new password? Ask the store owner.')).toBeInTheDocument();
  });
});
