import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { useFetchMock, apiMock } = vi.hoisted(() => ({ useFetchMock: vi.fn(), apiMock: vi.fn() }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: { id: 'test-user' } }) }));
vi.mock('../lib/hooks.js', () => ({
  useDebounced: (value) => value,
  useFetch: useFetchMock,
}));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import POS from './POS.jsx';

describe('POS order', () => {
  const product = { id: 'p1', name: 'Canned Milk', category: 'Dairy', price_centavos: 5500, stock_qty: 50, low_stock_threshold: 1, sale_mode: 'individual' };
  const people = [{ id: 'c1', name: 'Aling Nena', outstanding_centavos: 0 }, { id: 'c2', name: 'Cora Santos', outstanding_centavos: 0 }];
  const state = (rows) => ({ data: { data: rows }, loading: false, error: null, reload: vi.fn() });

  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
    apiMock.mockReset();
    const states = [state([product]), state([]), state(people)];
    useFetchMock.mockImplementation(() => states[(useFetchMock.mock.calls.length - 1) % states.length]);
  });

  it('charges Utang only to a chosen customer, then starts the next sale on Cash', async () => {
    apiMock.mockResolvedValue({ data: {
      sale_id: 's1', txn_no: 'TXN-1', created_at: '2026-12-12T01:00:00Z', cashier_name: 'Ana', store_name: 'Store',
      total_centavos: 5500, cash_received_centavos: 5500, change_centavos: 0, payment_method: 'utang', customer_name: 'Cora Santos', items: [],
    } });
    const user = userEvent.setup();
    render(<POS />);
    const card = screen.getByText('Canned Milk').closest('button');
    await user.click(card);
    await user.click(screen.getByRole('button', { name: 'Charge to Utang' }));
    expect(screen.getByLabelText('Utang customer')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Complete sale' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add customer' })).toBeEnabled();

    await user.selectOptions(screen.getByLabelText('Utang customer'), 'c2');
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(apiMock).toHaveBeenCalledWith('/api/checkout', expect.objectContaining({
      body: expect.objectContaining({ payment_method: 'utang', customer_id: 'c2' }),
    }));

    await user.click(await screen.findByRole('button', { name: 'Next customer' }));
    expect(screen.getByRole('button', { name: 'Cash' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(card);
    await user.click(screen.getByRole('button', { name: 'Charge to Utang' }));
    expect(screen.getByLabelText('Utang customer')).toHaveValue('');
  });

  it('keeps an unfinished order when the person leaves the page, with today’s price', async () => {
    const user = userEvent.setup();
    const first = render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    await user.click(screen.getByText('Canned Milk', { selector: 'button *' }).closest('button'));
    first.unmount();
    product.price_centavos = 6000;
    const second = render(<POS />);
    product.price_centavos = 5500;
    expect((await screen.findAllByText(/A price or the stock changed/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('₱120.00').length).toBeGreaterThan(0);
    second.unmount();
    const other = JSON.parse(window.localStorage.getItem('tindahan.order:test-user'));
    window.localStorage.setItem('tindahan.order:test-user', JSON.stringify({ ...other, day: '2020-01-01' }));
    render(<POS />);
    expect(screen.queryByText('₱120.00')).not.toBeInTheDocument();
  });

  it('finishes the sale on this device when there is no internet', async () => {
    apiMock.mockRejectedValue(Object.assign(new Error('No internet'), { status: 0 }));
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    fireEvent.change(screen.getByLabelText('Cash received (₱)'), { target: { value: '100' } });
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByText(/Saved on this device/)).toBeInTheDocument();
    expect(screen.getByTestId('final-change')).toHaveTextContent('₱45.00');
    const kept = Object.keys(window.localStorage).filter((key) => key.startsWith('tindahan.offline-sale:'));
    expect(kept).toHaveLength(1);
    // The same key as the request that got no answer, so the server can never record the sale twice.
    expect(kept[0]).toContain(apiMock.mock.calls[0][1].body.idempotency_key);
    expect(Object.keys(window.localStorage).some((key) => key.includes('pending-checkout'))).toBe(false);
  });

  it('asks to check the sale instead of calling it complete when this device cannot keep it', async () => {
    apiMock.mockRejectedValue(Object.assign(new Error('No internet'), { status: 0 }));
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    fireEvent.change(screen.getByLabelText('Cash received (₱)'), { target: { value: '100' } });
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByRole('button', { name: 'Retry the same sale' })).toBeInTheDocument();
    expect(screen.queryByTestId('receipt')).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('lets a quantity be erased and retyped, and restores it when left blank', async () => {
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    const qty = screen.getByLabelText('Quantity of Canned Milk');
    await user.type(qty, '{Backspace}');
    expect(qty).toHaveValue('');
    await user.type(qty, '5');
    expect(qty).toHaveValue('5');
    expect(screen.getByTestId('total')).toHaveTextContent('₱275.00');
    await user.type(qty, '{Backspace}');
    await user.tab();
    expect(qty).toHaveValue('5');
  });
});

describe('POS product cards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
    apiMock.mockReset();
  });

  it('shows product name, category, price, and stock together when a barcode is also present', () => {
    const product = {
      id: 'product-1',
      name: 'Mahabang Pangalan ng Produktong Dapat Buong Makita',
      image_path: 'products/product-1.jpg',
      barcode: '123456789',
      category: 'Meryenda',
      price_centavos: 4000,
      stock_qty: 3,
      low_stock_threshold: 1,
      sale_mode: 'individual',
    };
    const fetchStates = [
      { data: { data: [product] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
    ];
    useFetchMock.mockImplementation(() => fetchStates[(useFetchMock.mock.calls.length - 1) % fetchStates.length]);

    render(<POS />);

    const name = screen.getByText(product.name);
    const card = name.closest('.pos-product-card');
    expect(card).toHaveTextContent('Meryenda');
    expect(card).toHaveTextContent('₱40.00');
    expect(card).toHaveTextContent('3 in stock');
    expect(card).not.toHaveTextContent('SKU 123456789');
    expect(card.querySelector('.pos-product-image')).toHaveAttribute('src', expect.stringContaining('product-1.jpg'));
    fireEvent.click(screen.getByRole('button', { name: /Add .* to favorites/ }));
    expect(screen.getByRole('button', { name: /Remove .* from favorites/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(card);
    expect(card).toHaveTextContent('1 in this order');
  });

  it('captures a HID scan and adds the matched product to the cart', async () => {
    const product = {
      id: 'product-2',
      name: 'Canned Milk',
      barcode: '12345678',
      category: 'Dairy',
      price_centavos: 5500,
      stock_qty: 5,
      low_stock_threshold: 1,
      sale_mode: 'individual',
    };
    const fetchStates = [
      { data: { data: [product] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: null }, loading: false, error: null, reload: vi.fn() },
    ];
    useFetchMock.mockImplementation(() => fetchStates[(useFetchMock.mock.calls.length - 1) % fetchStates.length]);
    apiMock.mockResolvedValue({ data: product });

    render(<POS />);
    for (const key of '12345678') fireEvent.keyDown(document, { key });
    fireEvent.keyDown(document, { key: 'Enter' });

    expect(await screen.findByRole('status')).toHaveTextContent(/Success: Canned Milk|Processing/);
    expect(await screen.findByText('Canned Milk')).toBeInTheDocument();
    expect(apiMock).toHaveBeenCalledWith('/api/products/by-barcode?barcode=12345678');
  });
});
