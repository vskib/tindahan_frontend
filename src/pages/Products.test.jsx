import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../lib/productImages.js', () => ({ PRODUCT_IMAGE_TYPES: ['image/png'], MAX_PRODUCT_IMAGE_SIZE: 1, productImageUrl: () => '', uploadProductImage: vi.fn(), removeProductImage: vi.fn() }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ isOwner: true }) }));
vi.mock('../components/BarcodeScanner.jsx', () => ({
  useHidBarcodeScanner: () => {},
  default: ({ onScan }) => <button onClick={() => onScan('4800016644290')}>Fake camera</button>,
}));

import Products from './Products.jsx';

let owner;
beforeEach(() => {
  owner = null;
  apiMock.mockImplementation(async (path) => {
    if (!path.includes('by-barcode')) return { data: [], total: 0 };
    if (owner) return { data: owner };
    throw Object.assign(new Error('Not found'), { status: 404 });
  });
});
const scan = async () => {
  const user = userEvent.setup();
  render(<Products />);
  await user.click(screen.getByRole('button', { name: 'Add product' }));
  await user.type(screen.getByLabelText('Product name'), 'Egg');
  await user.click(screen.getByRole('button', { name: 'Scan barcode with the camera' }));
  await user.click(screen.getByRole('button', { name: 'Fake camera' }));
};

it('puts the scanned barcode in the product form and keeps what was typed', async () => {
  await scan();
  expect(screen.getByLabelText('Barcode / SKU (optional)')).toHaveValue('4800016644290');
  expect(screen.getByLabelText('Product name')).toHaveValue('Egg');
  expect(screen.queryByRole('button', { name: 'Fake camera' })).not.toBeInTheDocument();
});

it('explains that the cost is for one piece and warns when a bundle makes no profit', async () => {
  const user = userEvent.setup();
  render(<Products />);
  await user.click(screen.getByRole('button', { name: 'Add product' }));
  await user.selectOptions(screen.getByLabelText('Sale type'), 'bundle');
  await user.type(screen.getByLabelText('Units per bundle'), '3');
  await user.type(screen.getByLabelText('Bundle price (₱)'), '20');
  await user.type(screen.getByLabelText('Cost of ONE piece (₱)'), '18');
  expect(screen.getByText('No profit.').parentElement).toHaveTextContent('3 pieces cost you ₱54.00');
  await user.clear(screen.getByLabelText('Cost of ONE piece (₱)'));
  await user.type(screen.getByLabelText('Cost of ONE piece (₱)'), '6');
  expect(screen.getByText(/You earn/)).toHaveTextContent('You earn ₱2.00 on every bundle of 3.');
});

it('warns right away when another product already has the barcode', async () => {
  owner = { id: 'p9', name: 'Bear Brand' };
  await scan();
  await waitFor(() => expect(screen.getByText('Bear Brand already uses this barcode.')).toBeInTheDocument());
});

const withCategories = async () => {
  apiMock.mockImplementation(async (path) => (path === '/api/product-categories' ? { data: [{ id: 'c1', name: 'Snacks' }, { id: 'c2', name: 'Dairy' }] } : { data: [], total: 0 }));
  const user = userEvent.setup();
  render(<Products />);
  await screen.findAllByRole('option', { name: 'Snacks' });
  await user.click(screen.getByRole('button', { name: 'Add product' }));
  await user.type(screen.getByLabelText('Product name'), 'Egg');
  await user.type(screen.getByLabelText(/price \(₱\)/i), '9');
  await user.type(screen.getByLabelText('Cost (₱)'), '7');
  return user;
};
const posted = (path) => apiMock.mock.calls.filter(([url, options]) => url === path && options?.method === 'POST').map(([, options]) => options.body);

it('saves the category chosen from the list', async () => {
  const user = await withCategories();
  await user.selectOptions(screen.getByLabelText('Category'), 'Dairy');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(posted('/api/products')).toEqual([expect.objectContaining({ name: 'Egg', category: 'Dairy' })]));
  expect(posted('/api/product-categories')).toEqual([]);
});

it('adds a new category with the product, but never the same one twice', async () => {
  const user = await withCategories();
  apiMock.mockClear();
  await user.selectOptions(screen.getByLabelText('Category'), 'New category…');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Type the new category, or choose one from the list.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('New category name'), 'Frozen');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(posted('/api/products')).toEqual([expect.objectContaining({ category: 'Frozen' })]));
  expect(posted('/api/product-categories')).toEqual([{ name: 'Frozen' }]);
});

it('uses the category already there when it is typed again', async () => {
  const user = await withCategories();
  apiMock.mockClear();
  await user.selectOptions(screen.getByLabelText('Category'), 'New category…');
  await user.type(screen.getByLabelText('New category name'), 'snacks');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(posted('/api/products')).toEqual([expect.objectContaining({ category: 'Snacks' })]));
  expect(posted('/api/product-categories')).toEqual([]);
});

it('warns while typing a name that is already there, and does not save it again', async () => {
  const user = await withCategories();
  const message = 'You already have “Egg Large”. Edit that product instead, or use a different name.';
  apiMock.mockImplementation(async (path) => (path.includes('by-name') ? { data: new URLSearchParams(path.split('?')[1]).get('name') === 'egg large' ? { message } : null } : { data: [], total: 0 }));
  apiMock.mockClear();
  await user.clear(screen.getByLabelText('Product name'));
  await user.type(screen.getByLabelText('Product name'), 'egg large');
  expect(await screen.findByText(message)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(posted('/api/products')).toEqual([]);
  await user.type(screen.getByLabelText('Product name'), ' brown');
  expect(screen.queryByText(message)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(posted('/api/products')).toHaveLength(1));
});

it('shows the server’s answer when the name was not caught while typing', async () => {
  const user = await withCategories();
  apiMock.mockImplementation(async (path, options) => {
    if (options?.method === 'POST') throw Object.assign(new Error('You already have “Egg”.'), { code: 'DUPLICATE_NAME' });
    return { data: null };
  });
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('You already have “Egg”.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
});
