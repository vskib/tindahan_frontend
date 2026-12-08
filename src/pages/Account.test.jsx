import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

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
    render(<Account />);
    expect(screen.getByText('Mga pahintulot sa tindahan')).toBeInTheDocument();
    expect(screen.getByText('Mamahala ng mga produkto at stock')).toBeInTheDocument();
    expect(screen.getByText('Tingnan ang lahat ng benta at ulat ng tindahan')).toBeInTheDocument();
    expect(screen.getByText('Iyong tungkulin')).toBeInTheDocument();
    expect(screen.getByText('Mga account ng tauhan')).toBeInTheDocument();
  });

  it('explains cashier access without showing owner staff controls', () => {
    setAuth('cashier');
    render(<Account />);
    expect(screen.getByText('Magproseso ng benta at mag-print ng resibo')).toBeInTheDocument();
    expect(screen.getByText('Tingnan ang sarili mong kasaysayan ng benta')).toBeInTheDocument();
    expect(screen.getByText('Iyong tungkulin')).toBeInTheDocument();
    expect(screen.queryByText('Mga account ng tauhan')).not.toBeInTheDocument();
  });
});
