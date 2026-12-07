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

    expect(await screen.findByText('Daily sales overview')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /bar chart of total sales per day/i })).toBeInTheDocument();
    expect(screen.getByText('Inventory stock status')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Best-selling products')).toBeInTheDocument();
    expect(await screen.findByText('Pandesal')).toBeInTheDocument();
    expect(screen.getByText('Sales by category')).toBeInTheDocument();
    expect(screen.getByText('Bakery')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Weekly' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByText('Sales performance · Last 12 weeks')).toBeInTheDocument();
  });
});
