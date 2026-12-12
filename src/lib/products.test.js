import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('./api.js', () => ({ api: apiMock }));

import { fetchAllProducts } from './products.js';

describe('fetchAllProducts', () => {
  const catalog = Array.from({ length: 250 }, (_, i) => ({ id: `p${i}` }));
  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockImplementation(async (path) => {
      const page = Number(new URL(path, 'http://x').searchParams.get('page'));
      return { data: catalog.slice((page - 1) * 100, page * 100), total: catalog.length };
    });
  });

  it('returns products beyond the first 100 in order', async () => {
    const { data } = await fetchAllProducts({ category: 'Rice & Noodles', search: 'a' });
    expect(data).toEqual(catalog);
    expect(apiMock).toHaveBeenCalledTimes(3);
    expect(apiMock).toHaveBeenLastCalledWith('/api/products?pageSize=100&page=3&category=Rice%20%26%20Noodles&search=a');
  });

  it('makes a single request for a small catalog and reports failures', async () => {
    apiMock.mockResolvedValueOnce({ data: [{ id: 'a' }], total: 1 });
    expect((await fetchAllProducts()).data).toEqual([{ id: 'a' }]);
    expect(apiMock).toHaveBeenCalledTimes(1);
    apiMock.mockResolvedValueOnce({ data: catalog.slice(0, 100), total: 250 }).mockRejectedValueOnce(new Error('offline'));
    await expect(fetchAllProducts()).rejects.toThrow('offline');
  });
});
