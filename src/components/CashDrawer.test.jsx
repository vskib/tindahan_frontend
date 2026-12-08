import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: { id: 'cashier-1' } }) }));

import CashDrawer from './CashDrawer.jsx';

describe('CashDrawer', () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it('shows the computed cash balance and persists opening float as centavos', async () => {
    let record = {
      date: '2026-12-09',
      opening_cash_centavos: 10000,
      counted_cash_centavos: 19500,
      cash_sales_centavos: 10000,
      hulog_cash_centavos: 0,
      cash_expenses_centavos: 500,
      ewallet_sales_centavos: 4000,
      utang_charged_centavos: 2500,
      expected_cash_centavos: 19500,
    };
    apiMock.mockImplementation(async (_path, options = {}) => {
      if (options.method === 'PUT') {
        record = { ...record, ...options.body };
        return { data: record };
      }
      return { data: record };
    });

    render(<CashDrawer />);
    expect(await screen.findByText('Expected cash in counter')).toBeInTheDocument();
    await screen.findByDisplayValue('100.00');
    expect(screen.getByText('Balanced')).toBeInTheDocument();

    const user = userEvent.setup();
    const opening = screen.getByLabelText('Opening cash / panukli float (₱)');
    await user.clear(opening);
    await user.type(opening, '150.00');
    await user.click(screen.getAllByRole('button', { name: 'Save' })[0]);

    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(
      expect.stringMatching(/^\/api\/cash-drawer\?date=/),
      expect.objectContaining({ method: 'PUT', body: { opening_cash_centavos: 15000 } }),
    ));
    expect(screen.getByText(/GCash \/ Maya sales/)).toHaveTextContent('₱40.00');
  });
});
