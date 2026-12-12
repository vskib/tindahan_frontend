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
