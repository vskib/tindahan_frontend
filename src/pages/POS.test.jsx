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
      { data: { data: {
        opening_cash_centavos: 0, counted_cash_centavos: null, cash_sales_centavos: 0,
        hulog_cash_centavos: 0, cash_expenses_centavos: 0, expected_cash_centavos: 0,
        ewallet_sales_centavos: 0, utang_charged_centavos: 0,
      } }, loading: false, error: null, reload: vi.fn() },
    ];
    useFetchMock.mockImplementation(() => fetchStates[(useFetchMock.mock.calls.length - 1) % fetchStates.length]);

    render(<POS />);

    const name = screen.getByText(product.name);
    const card = name.closest('.pos-product-card');
    expect(card).toHaveTextContent('Meryenda');
    expect(card).toHaveTextContent('₱40.00');
    expect(card).toHaveTextContent('3 in stock');
    expect(card).not.toHaveTextContent('SKU 123456789');
    expect(card.querySelector('.pos-product-media')).toHaveClass('bg-transparent', 'border-0');
    expect(card.querySelector('.pos-product-media .pos-product-image')).toHaveClass(
      'w-full',
      'h-full',
      'p-1',
      'object-contain',
      'mix-blend-multiply',
    );
    expect(screen.getByRole('button', { name: /Add .* to favorites/ })).toHaveClass('absolute', 'right-3.5', 'top-3.5', 'z-10');
    expect(document.querySelector('.pos-search-hint')).not.toBeInTheDocument();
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
