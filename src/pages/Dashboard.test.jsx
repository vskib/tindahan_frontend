import { vi, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { todayYmd } from '../lib/format.js';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import Dashboard from './Dashboard.jsx';

describe('Dashboard charts', () => {
  it('renders daily sales, stock, best sellers, category sales and selectable trend intervals', async () => {
    const today = todayYmd();
    apiMock.mockImplementation((path) => {
      if (path === '/api/dashboard') return Promise.resolve({ data: {
        today_total_centavos: 2500,
        today_transactions: 1,
        active_products: 4,
        low_stock_count: 2,
        inventory_status: { available_count: 2, low_stock_count: 1, out_of_stock_count: 1 },
        low_stock: [],
        recent_sales: [],
      } });
      if (path.startsWith('/api/reports/daily-sales')) return Promise.resolve({ data: [{ day: today, total_centavos: 2500 }] });
      if (path === '/api/reports/product-sales') return Promise.resolve({ data: {
        products: [{ product_id: 'p1', product_name: 'Pandesal', qty_sold: 8, total_centavos: 2400 }],
        categories: [{ category: 'Bakery', qty_sold: 8, total_centavos: 2400 }],
      } });
      throw new Error(`Unexpected dashboard request: ${path}`);
    });

    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(await screen.findByText('Buod ng benta bawat araw')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /bar chart ng kabuuang benta bawat araw/i })).toBeInTheDocument();
    expect(screen.getByText('Kalagayan ng stock')).toBeInTheDocument();
    expect(screen.getByText('May stock')).toBeInTheDocument();
    expect(screen.getByText('Ubos na ang stock')).toBeInTheDocument();
    expect(screen.getByText('Mga pinakamabentang produkto')).toBeInTheDocument();
    expect(await screen.findByText('Pandesal')).toBeInTheDocument();
    expect(screen.getByText('Benta ayon sa kategorya')).toBeInTheDocument();
    expect(screen.getByText('Bakery')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Lingguhan' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lingguhan' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByText('Kita sa benta · nakaraang 12 linggo')).toBeInTheDocument();
  });

  it('uses semantic KPI colors and offers a sale action when charts are empty', async () => {
    apiMock.mockImplementation((path) => {
      if (path === '/api/dashboard') return Promise.resolve({ data: {
        today_total_centavos: 0,
        today_estimated_gross_profit_centavos: 0,
        today_payment_totals: { cash: 0, ewallet: 0, utang: 0 },
        active_products: 0,
        low_stock_count: 0,
        inventory_status: { available_count: 0, low_stock_count: 0, out_of_stock_count: 0 },
        low_stock: [],
        recent_sales: [],
      } });
      if (path.startsWith('/api/reports/daily-sales')) return Promise.resolve({ data: [] });
      if (path === '/api/reports/product-sales') return Promise.resolve({ data: { products: [], categories: [] } });
      throw new Error(`Unexpected dashboard request: ${path}`);
    });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    const badgeColor = (label) => screen.getByText(label).parentElement.querySelector('.badge').style.backgroundColor;
    await screen.findByText('Buod ng benta bawat araw');
    expect(badgeColor('Kabuuang produkto')).toBe('rgb(21, 128, 61)');
    expect(badgeColor('Babala: kaunti na ang stock')).toBe('rgb(217, 119, 6)');
    expect(badgeColor('Mga ubos na produkto')).toBe('rgb(225, 29, 72)');
    expect(badgeColor('Benta ngayong araw')).toBe('rgb(21, 128, 61)');
    expect(screen.getAllByRole('link', { name: /magsimula ng benta/i })).toHaveLength(2);
  });
});
