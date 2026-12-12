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
        today_estimated_gross_profit_centavos: 800,
        today_uncosted_sales_centavos: 500,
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
      if (path.startsWith('/api/cash-drawer')) return Promise.resolve({ data: { opening_cash_centavos: 50000, expected_cash_centavos: 50000 } });
      if (path === '/api/inventory/expiring') return Promise.resolve({ data: [{ id: 'e1', expired: true }, { id: 'e2', expired: false }, { id: 'e3', expired: false }] });
      throw new Error(`Unexpected dashboard request: ${path}`);
    });

    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(await screen.findByText('Daily sales summary')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /daily total sales for the last seven days/i })).toBeInTheDocument();
    expect(await screen.findByText('Profit: ₱5.00 in sales is not included because those items have no recorded cost.')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Best-selling products')).toBeInTheDocument();
    expect(await screen.findByText('Pandesal')).toBeInTheDocument();
    expect(screen.getByText('Sales by category')).toBeInTheDocument();
    expect(screen.getByText('Bakery')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Weekly' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByText('Total sales, previous 12 weeks')).toBeInTheDocument();
  });

  it('offers a sale action when charts are empty', async () => {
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
      if (path.startsWith('/api/cash-drawer')) return Promise.resolve({ data: { opening_cash_centavos: 0, expected_cash_centavos: 0 } });
      if (path === '/api/inventory/expiring') return Promise.resolve({ data: [] });
      throw new Error(`Unexpected dashboard request: ${path}`);
    });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    await screen.findByText('Daily sales summary');
    expect(screen.queryByText(/is not included/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('link', { name: /start selling/i })).toHaveLength(2));
  });
});
