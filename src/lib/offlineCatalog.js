import { api } from './api.js';
import { fetchAllProducts } from './products.js';

// The last product list and Utang list seen on this device, so selling can go on without internet.
// Product costs are never kept here: a cashier could open the same phone.
const PRODUCTS_KEY = 'tindahan.offline-products';
const CUSTOMERS_KEY = 'tindahan.offline-customers';

const read = (key) => { try { return JSON.parse(window.localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* selling online still works */ } };

export const clearOfflineCatalog = () => [PRODUCTS_KEY, CUSTOMERS_KEY].forEach((key) => window.localStorage.removeItem(key));

const matches = (product, term) => [product.name, product.barcode, product.category]
  .some((text) => text?.toLowerCase().includes(term.trim().toLowerCase()));

export async function loadProducts({ category = '', search = '' } = {}) {
  try {
    const result = await fetchAllProducts({ category, search });
    if (!category && !search) write(PRODUCTS_KEY, result.data.map(({ cost_centavos, ...product }) => product));
    return result;
  } catch (error) {
    const saved = error.status === 0 && read(PRODUCTS_KEY);
    if (!saved) throw error;
    const data = saved.filter((product) => (!category || product.category === category) && (!search || matches(product, search)));
    return { data, total: data.length };
  }
}

export async function loadCustomers() {
  try {
    const result = await api('/api/customers');
    write(CUSTOMERS_KEY, result.data);
    return result;
  } catch (error) {
    const saved = error.status === 0 && read(CUSTOMERS_KEY);
    if (!saved) throw error;
    return { data: saved };
  }
}

/** The product with this barcode, or null. */
export async function findByBarcode(barcode) {
  try {
    return (await api(`/api/products/by-barcode?barcode=${encodeURIComponent(barcode)}`)).data;
  } catch (error) {
    if (error.status === 404) return null;
    const saved = error.status === 0 && read(PRODUCTS_KEY);
    if (!saved) throw error;
    return saved.find((product) => product.barcode?.toLowerCase() === barcode.toLowerCase()) ?? null;
  }
}

export async function searchProducts(term) {
  try {
    return (await api(`/api/products?pageSize=5&search=${encodeURIComponent(term)}`)).data;
  } catch (error) {
    const saved = error.status === 0 && read(PRODUCTS_KEY);
    if (!saved) throw error;
    return saved.filter((product) => matches(product, term)).slice(0, 5);
  }
}

/** Keeps stock and Utang balances right on this device until the sale is uploaded. */
export function applyOfflineSale(sale) {
  const sold = new Map(sale.items.filter((item) => item.product_id).map((item) => [item.product_id, item.qty * item.units_per_sale]));
  const products = read(PRODUCTS_KEY);
  if (products) write(PRODUCTS_KEY, products.map((product) => (sold.has(product.id)
    ? { ...product, stock_qty: Math.max(0, product.stock_qty - sold.get(product.id)) } : product)));
  const customers = sale.payment_method === 'utang' && read(CUSTOMERS_KEY);
  if (customers) write(CUSTOMERS_KEY, customers.map((customer) => (customer.id === sale.customer_id
    ? { ...customer, outstanding_centavos: Number(customer.outstanding_centavos) + sale.receipt.total_centavos } : customer)));
}
