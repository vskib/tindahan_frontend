import { api } from './api.js';

const PAGE_SIZE = 100;   // the most the API returns at once

/** Loads every matching product, not just the first page, in the server's order. */
export async function fetchAllProducts({ category = '', search = '' } = {}) {
  const load = (page) => api(`/api/products?pageSize=${PAGE_SIZE}&page=${page}&category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}`);
  const first = await load(1);
  const pages = Math.ceil((first.total ?? 0) / PAGE_SIZE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => load(i + 2)));
  // Products can shift between pages if the catalog changes while loading, so keep each one once.
  const byId = new Map([first, ...rest].flatMap((page) => page.data).map((product) => [product.id, product]));
  return { ...first, data: [...byId.values()] };
}
