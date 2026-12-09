import { vi, describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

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
      expect.objectContaining({ method: 'POST', body: expect.objectContaining({
        sale_id: 'sale-1', amount_centavos: 2000, payment_method: 'ewallet',
      }) }),
    ));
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
