import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { useFetchMock } = vi.hoisted(() => ({ useFetchMock: vi.fn() }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: { id: 'test-user' } }) }));
vi.mock('../lib/hooks.js', () => ({
  useDebounced: (value) => value,
  useFetch: useFetchMock,
}));

import POS from './POS.jsx';

describe('POS product cards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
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
});
