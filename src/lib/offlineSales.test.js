import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('./api.js', () => ({ api: apiMock }));

import { findByBarcode, loadCustomers, loadProducts } from './offlineCatalog.js';
import { pendingSales, removeOfflineSale, saveOfflineSale, uploadOfflineSales } from './offlineSales.js';

const fail = (status, message = 'x') => Object.assign(new Error(message), { status });
const ana = { id: 'ana', full_name: 'Ana Cruz', store_name: 'Store' };
const products = [
  { id: 'p1', name: 'Coke Mismo', barcode: '4800ABC', category: 'Beverages', price_centavos: 2000, cost_centavos: 1500, stock_qty: 10 },
  { id: 'p2', name: 'Egg', barcode: null, category: 'Dairy', price_centavos: 2500, cost_centavos: 2000, stock_qty: 7 },
];
const cart = [
  { product_id: 'p1', name: 'Coke Mismo', price_centavos: 2000, qty: 2, units_per_sale: 1 },
  { product_id: 'p2', name: 'Egg', price_centavos: 2500, qty: 1, units_per_sale: 3 },
  { product_id: 'custom:1', name: 'Ice', price_centavos: 500, qty: 1, units_per_sale: 1, custom: true },
];
const sale = (key, over = {}) => ({ key, cart, cash: 10000, paymentMethod: 'cash', customerId: null, soldAt: `2026-12-12T0${key.length}:00:00.000Z`, ...over });

beforeEach(async () => {
  window.localStorage.clear();
  apiMock.mockReset();
  pendingSales().slice().forEach((row) => removeOfflineSale(row.key));
  apiMock.mockImplementation(async (path) => (path === '/api/customers'
    ? { data: [{ id: 'c1', name: 'Nena', outstanding_centavos: '1000' }] } : { data: products, total: 2 }));
  await loadProducts(); await loadCustomers();
  apiMock.mockReset();
  apiMock.mockRejectedValue(fail(0));
});

describe('selling without internet', () => {
  it('finds products from the last list, and never keeps their cost on the device', async () => {
    expect((await loadProducts({ search: 'coke' })).data.map((p) => p.id)).toEqual(['p1']);
    expect((await loadProducts({ category: 'Dairy' })).data.map((p) => p.id)).toEqual(['p2']);
    expect((await findByBarcode('4800abc')).id).toBe('p1');
    expect(await findByBarcode('000')).toBeNull();
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('cost_centavos');
  });

  it('does not show old data when the server answered with an error', async () => {
    apiMock.mockRejectedValue(fail(500));
    await expect(loadProducts()).rejects.toMatchObject({ status: 500 });
  });

  it('keeps the sale with its prices and time, and counts down stock and Utang here', async () => {
    const receipt = saveOfflineSale(sale('a', { paymentMethod: 'utang', customerId: 'c1', cash: 7000 }), { profile: ana, customer: { name: 'Nena' } });
    expect(receipt).toMatchObject({ total_centavos: 7000, change_centavos: 0, customer_name: 'Nena', cashier_name: 'Ana Cruz' });
    expect(pendingSales()[0].items).toEqual([
      { product_id: 'p1', name: 'Coke Mismo', unit_price_centavos: 2000, qty: 2, units_per_sale: 1 },
      { product_id: 'p2', name: 'Egg', unit_price_centavos: 2500, qty: 1, units_per_sale: 3 },
      { product_id: null, name: 'Ice', unit_price_centavos: 500, qty: 1, units_per_sale: 1 },
    ]);
    expect((await loadProducts()).data.map((p) => p.stock_qty)).toEqual([8, 4]);
    expect((await loadCustomers()).data[0].outstanding_centavos).toBe(8000);
  });

  it('says so when the device cannot store the sale', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(() => saveOfflineSale(sale('a'), { profile: ana })).toThrow('full');
    spy.mockRestore();
    expect(pendingSales()).toHaveLength(0);
  });
});

describe('uploading', () => {
  it('sends the oldest first, only this person’s, and stops when the connection drops again', async () => {
    saveOfflineSale(sale('bb'), { profile: ana });
    saveOfflineSale(sale('a'), { profile: ana });
    saveOfflineSale(sale('ccc'), { profile: ana });
    saveOfflineSale(sale('dddd'), { profile: { ...ana, id: 'ben' } });
    const sent = [];
    apiMock.mockImplementation(async (_path, { body }) => { sent.push(body.idempotency_key); if (body.idempotency_key === 'bb') throw fail(0); return { data: {} }; });
    expect(await uploadOfflineSales('ana')).toBe(1);
    expect(sent).toEqual(['a', 'bb']);
    expect(pendingSales().map((row) => row.key)).toEqual(['bb', 'ccc', 'dddd']);
  });

  it('sets a refused sale aside, uploads the rest, and tries it again only when asked', async () => {
    saveOfflineSale(sale('a'), { profile: ana });
    saveOfflineSale(sale('bb'), { profile: ana });
    apiMock.mockImplementation(async (_path, { body }) => { if (body.idempotency_key === 'a') throw fail(400, 'Not valid'); return { data: {} }; });
    await uploadOfflineSales('ana');
    expect(pendingSales().map((row) => [row.key, row.error])).toEqual([['a', 'Not valid']]);
    apiMock.mockReset(); apiMock.mockResolvedValue({ data: {} });
    await uploadOfflineSales('ana');
    expect(apiMock).not.toHaveBeenCalled();
    await uploadOfflineSales('ana', { retryRefused: true });
    expect(pendingSales()).toHaveLength(0);
  });

  it.each([401, 403, 429, 500, 503])('keeps sales waiting after a %s answer', async (status) => {
    saveOfflineSale(sale('a'), { profile: ana });
    apiMock.mockRejectedValue(fail(status));
    await uploadOfflineSales('ana');
    expect(pendingSales().map((row) => row.error)).toEqual([null]);
  });

  it('uploads each sale once when two things start the upload together', async () => {
    saveOfflineSale(sale('a'), { profile: ana });
    apiMock.mockReset(); apiMock.mockResolvedValue({ data: {} });
    await Promise.all([uploadOfflineSales('ana'), uploadOfflineSales('ana')]);
    expect(apiMock).toHaveBeenCalledTimes(1);
  });
});
