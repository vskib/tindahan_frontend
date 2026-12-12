import { vi, describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ isOwner: true, profile: { store_name: 'Store' } }) }));

import Utang from './Utang.jsx';

describe('Customer credit (Utang)', () => {
  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockImplementation((path) => {
      if (path === '/api/customers') return Promise.resolve({ data: [{
        id: 'customer-1', name: 'Aling Nena', nickname_address: 'Katabi ng tindahan',
        credit_limit_centavos: 10000, outstanding_centavos: 5000,
      }] });
      if (path === '/api/customers/customer-1/credit') return Promise.resolve({ data: {
        customer: { id: 'customer-1', name: 'Aling Nena', nickname_address: 'Katabi ng tindahan', outstanding_centavos: 5000 },
        sales: [{
          id: 'sale-1', txn_no: 'TXN-1', created_at: '2026-12-08T10:00:00Z',
          total_centavos: 10000, paid_centavos: 5000, balance_centavos: 5000,
          cashier: { full_name: 'Cashier' },
          items: [{ product_id: 'p1', product_name: 'Sardinas', qty: 2, line_total_centavos: 10000 }],
          payments: [],
        }],
      } });
      if (path === '/api/customers/customer-1/payments') return Promise.resolve({ data: { balance_centavos: 3000 } });
      throw new Error(`Unexpected Utang request: ${path}`);
    });
  });

  it('shows itemized credit and records a partial GCash Hulog', async () => {
    const user = userEvent.setup();
    render(<Utang />);
    expect(await screen.findByText('Aling Nena')).toBeInTheDocument();
    expect(await screen.findByText(/Sardinas/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record payment' }));
    await user.clear(screen.getByLabelText('Payment amount (₱)'));
    await user.type(screen.getByLabelText('Payment amount (₱)'), '20');
    await user.selectOptions(screen.getByLabelText('Received via'), 'ewallet');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(
      '/api/customers/customer-1/payments',
      expect.objectContaining({ method: 'POST', body: {
        amount_centavos: 2000, payment_method: 'ewallet', idempotency_key: expect.any(String),   // no sale_id: oldest sales first
      } }),
    ));
  });

  it('can pay one sale only, and keeps paid sales out of the way', async () => {
    const sale = (id, balance_centavos) => ({ id, txn_no: id, created_at: '2026-12-08T10:00:00Z', total_centavos: 4000, paid_centavos: 4000 - balance_centavos, balance_centavos, cashier: { full_name: 'Ana' }, items: [], payments: [] });
    const usual = apiMock.getMockImplementation();
    apiMock.mockImplementation((path, options) => (path === '/api/customers/customer-1/credit'
      ? Promise.resolve({ data: { customer: { id: 'customer-1', name: 'Aling Nena', outstanding_centavos: 5000 }, sales: [sale('NEW', 4000), sale('OLD', 1000), sale('DONE', 0)] } })
      : usual(path, options)));
    const user = userEvent.setup();
    render(<Utang />);
    await user.click((await screen.findAllByRole('button', { name: 'Pay only this sale' }))[1]);
    expect(screen.getByLabelText('Payment amount (₱)')).toHaveValue('10.00');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/api/customers/customer-1/payments',
      expect.objectContaining({ body: expect.objectContaining({ sale_id: 'OLD', amount_centavos: 1000 }) })));
    expect(screen.queryByText(/DONE/)).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Show 1 paid sale' }));
    expect(screen.getByText(/DONE/)).toBeInTheDocument();
  });

  it('lets the owner change the customer’s name and limit', async () => {
    const usual = apiMock.getMockImplementation();
    apiMock.mockImplementation((path, options) => (options?.method === 'PATCH' ? Promise.resolve({ data: {} }) : usual(path, options)));
    const user = userEvent.setup();
    render(<Utang />);
    await user.click(await screen.findByRole('button', { name: 'Edit Aling Nena' }));
    const limit = screen.getByDisplayValue('100.00');
    await user.clear(limit);
    await user.type(limit, '250');
    await user.click(screen.getByRole('dialog').querySelector('button.btn-primary'));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/api/customers/customer-1',
      { method: 'PATCH', body: { name: 'Aling Nena', nickname_address: 'Katabi ng tindahan', credit_limit_centavos: 25000 } }));
  });

  it('lets the user remove a fully paid customer from the active Utang list', async () => {
    apiMock.mockImplementation((path, options = {}) => {
      if (path === '/api/customers') return Promise.resolve({ data: [{
        id: 'customer-1', name: 'Aling Nena', nickname_address: '',
        credit_limit_centavos: null, outstanding_centavos: 0,
      }] });
      if (path === '/api/customers/customer-1/credit') return Promise.resolve({ data: {
        customer: { id: 'customer-1', name: 'Aling Nena', nickname_address: '', outstanding_centavos: 0 },
        sales: [],
      } });
      if (path === '/api/customers/customer-1' && options.method === 'DELETE') {
        return Promise.resolve({ data: { id: 'customer-1', is_active: false } });
      }
      throw new Error(`Unexpected Utang request: ${path}`);
    });
    const user = userEvent.setup();
    render(<Utang />);
    await user.click(await screen.findByRole('button', { name: 'Remove Aling Nena from Utang list' }));
    await user.click(screen.getByRole('button', { name: 'Remove customer' }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(
      '/api/customers/customer-1',
      { method: 'DELETE' },
    ));
  });
});
