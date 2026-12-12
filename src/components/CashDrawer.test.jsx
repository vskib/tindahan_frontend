import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ isOwner: true, profile: { id: 'cashier-1' } }) }));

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

  it('keeps unsaved typing when the drawer refreshes in the background', async () => {
    let record = { opening_cash_centavos: 10000, counted_cash_centavos: null, expected_cash_centavos: 10000 };
    apiMock.mockImplementation(async (_path, options = {}) => {
      if (options.method === 'PUT') record = { ...record, ...options.body };
      return { data: { ...record } };
    });
    render(<CashDrawer />);
    const opening = await screen.findByDisplayValue('100.00');
    const counted = screen.getByLabelText('End-of-day cash count · Sarado ng Kaha');
    const user = userEvent.setup();
    await user.type(counted, '123');

    // Another sale and another device's opening cash arrive while the count is being typed.
    record = { ...record, opening_cash_centavos: 20000, expected_cash_centavos: 25000 };
    act(() => { window.dispatchEvent(new Event('cash-drawer-update')); });
    expect(await screen.findByText('₱250.00')).toBeInTheDocument();
    expect(counted).toHaveValue('123');
    await waitFor(() => expect(opening).toHaveValue('200.00'));

    // Once saved, the field follows the stored value again.
    await user.click(screen.getAllByRole('button', { name: 'Save' })[1]);
    await waitFor(() => expect(counted).toHaveValue('123.00'));
  });

  it('records cash taken out once, even when the first try fails, and lets the owner delete it', async () => {
    const movements = [];
    const sent = [];
    apiMock.mockImplementation(async (path, options = {}) => {
      if (options.method === 'POST') {
        sent.push(options.body);
        if (sent.length === 1) throw new Error('No internet');
        movements.push({ ...options.body, created_at: '2026-12-12T05:00:00Z', by: { full_name: 'Ana' } });
        return { data: {} };
      }
      if (options.method === 'DELETE') { movements.length = 0; return { data: {} }; }
      return { data: { opening_cash_centavos: 0, counted_cash_centavos: null, expected_cash_centavos: 0, movements: [...movements] } };
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    render(<CashDrawer />);
    await user.click(await screen.findByRole('button', { name: 'Cash in or out' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByLabelText(/Paid a supplier/));
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(dialog.getByRole('alert')).toHaveTextContent('Enter an amount');
    await user.type(dialog.getByLabelText('Amount (₱)'), '350.50');
    await user.type(dialog.getByLabelText('Note (optional)'), 'Coke');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByText('No internet')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Paid a supplier: Coke')).toBeInTheDocument();
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[0]).toEqual({ id: expect.any(String), kind: 'supplier', amount_centavos: 35050, note: 'Coke' });
    await user.click(screen.getByRole('button', { name: /^Delete Paid a supplier/ }));
    await waitFor(() => expect(screen.queryByText('Paid a supplier: Coke')).not.toBeInTheDocument());
  });
});
