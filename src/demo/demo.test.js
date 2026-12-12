import { afterEach, expect, it, vi } from 'vitest';
import { addDays, todayYmd } from '../lib/format.js';
import { demoGet } from './data.js';

const get = (path, role = 'owner') => demoGet(path, role);
const today = todayYmd();
const from = addDays(today, -29);
const total = (rows) => rows.reduce((sum, row) => sum + row.total_centavos, 0);
const realStorage = { localStorage: window.localStorage, sessionStorage: window.sessionStorage };

afterEach(() => {
  for (const [name, value] of Object.entries(realStorage)) Object.defineProperty(window, name, { configurable: true, value });
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('adds up: the dashboard, cash drawer, reports and sales list agree', () => {
  const dash = get('/api/dashboard').data;
  const report = get(`/api/reports/period-sales?from=${today}&to=${today}&period=day`);
  const list = get(`/api/sales?from=${today}&to=${today}&pageSize=100`);
  expect(dash.today_transactions).toBeGreaterThan(5);
  expect(report.data.at(-1).total_centavos).toBe(dash.today_total_centavos);
  expect(total(list.data.filter((sale) => !sale.void))).toBe(dash.today_total_centavos);
  expect(report.cash_days[0]).toEqual(get(`/api/cash-drawer?date=${today}`).data);
  const month = get(`/api/reports/period-sales?from=${from}&to=${today}&period=day`);
  expect(total(get(`/api/reports/daily-sales?from=${from}&to=${today}`).data)).toBe(total(month.data));
  expect(month.data.every((row) => row.estimated_gross_profit_centavos > 0)).toBe(true);
});

it('has a stock history that leads to the stock of today and never goes below zero', () => {
  const moves = get('/api/inventory/movements?page=1&pageSize=5000').data;
  expect(Math.min(...moves.map((move) => move.qty_after))).toBeGreaterThanOrEqual(0);
  for (const product of get('/api/products?pageSize=100').data) {
    const mine = moves.filter((move) => move.product.id === product.id);
    expect(mine[0].qty_after).toBe(product.stock_qty);
    mine.slice(0, -1).forEach((move, i) => expect(move.qty_after - move.delta).toBe(mine[i + 1].qty_after));
  }
});

it('has Utang that adds up and stays within the limit', () => {
  const customers = get('/api/customers').data;
  expect(customers.filter((customer) => customer.outstanding_centavos > 0).length).toBeGreaterThan(2);
  for (const customer of customers) {
    expect(customer.outstanding_centavos).toBeLessThanOrEqual(customer.credit_limit_centavos ?? Infinity);
    for (const sale of get(`/api/customers/${customer.id}/credit`).data.sales) expect(sale.balance_centavos).toBeGreaterThanOrEqual(0);
  }
});

it('shows the cashier view only what a cashier may see', () => {
  for (const path of ['/api/dashboard', '/api/users', '/api/backup/sales', '/api/inventory/movements']) expect(get(path, 'cashier')).toBeUndefined();
  expect(JSON.stringify(get('/api/products?pageSize=100', 'cashier'))).not.toContain('cost');
  const sales = get('/api/sales?pageSize=1000', 'cashier').data;
  expect(new Set(sales.map((sale) => sale.cashier.full_name))).toEqual(new Set(['Jenny Cruz']));
  expect(JSON.stringify(get(`/api/reports/period-sales?from=${from}&to=${today}&period=week`, 'cashier'))).not.toMatch(/profit|cash_days/);
});

it('never contacts the server, refuses every change, and leaves the real store’s saved details alone', async () => {
  window.localStorage.setItem('tindahan.profile', 'real store');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.history.replaceState(null, '', '/?demo=cashier');
  vi.resetModules();
  await import('./mode.js');
  const { api } = await import('../lib/api.js');
  const { checkConnection } = await import('../lib/connection.js');

  expect(window.localStorage.getItem('tindahan.profile')).toBeNull();
  window.localStorage.setItem('tindahan.profile', 'demo');
  expect((await api('/api/me')).data.full_name).toBe('Jenny Cruz');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    await expect(api('/api/checkout', { method })).rejects.toMatchObject({ status: 403, code: 'DEMO' });
  }
  await checkConnection();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(realStorage.localStorage.getItem('tindahan.profile')).toBe('real store');
});
