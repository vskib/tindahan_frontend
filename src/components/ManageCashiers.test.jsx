import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ email: 'mystore@gmail.com', profile: { id: 'o' } }) }));

import { askOwnerText, easyPassword, ownerInboxEmail } from '../lib/cashierAccount.js';
import ManageCashiers from './ManageCashiers.jsx';

const rows = [
  { id: 'o', full_name: 'Maria Cruz', role: 'owner', is_active: true, email: 'mystore@gmail.com' },
  { id: 'a', full_name: 'Ana Reyes', role: 'cashier', is_active: true, email: 'ana@made-up.ph' },
];
const changes = () => apiMock.mock.calls.filter(([, options]) => options?.method);
beforeEach(() => { apiMock.mockReset(); apiMock.mockResolvedValue({ data: rows }); });
const openAna = async (user) => { render(<ManageCashiers />); await user.click(await screen.findByRole('button', { name: 'Manage Ana Reyes' })); };

it('gives a cashier a new password, then shows a message to send them', async () => {
  const user = userEvent.setup();
  await openAna(user);
  expect(screen.queryByText('Maria Cruz')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Make one' }));
  const password = screen.getByRole('textbox', { name: 'New password' }).value;
  expect(password.length).toBeGreaterThanOrEqual(10);
  await user.click(screen.getByRole('button', { name: 'Save new password' }));
  expect(changes()).toEqual([['/api/users/a', { method: 'PATCH', body: { password } }]]);
  const sent = await screen.findByRole('dialog', { name: 'New password saved' });
  expect(sent).toHaveTextContent(password);
  expect(sent).toHaveTextContent('ana@made-up.ph');
});

it('replaces a made-up email with one that reaches the owner', async () => {
  const user = userEvent.setup();
  await openAna(user);
  await user.click(screen.getByRole('button', { name: 'Use mystore+ana@gmail.com' }));
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(changes()).toEqual([['/api/users/a', { method: 'PATCH', body: { email: 'mystore+ana@gmail.com' } }]]);
  expect(await screen.findByRole('status')).toHaveTextContent('Ana now signs in with the new email.');
});

it('asks before turning an account off', async () => {
  const user = userEvent.setup();
  await openAna(user);
  await user.click(screen.getByRole('button', { name: 'Turn off account' }));
  expect(changes()).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Yes, turn it off' }));
  expect(changes()).toEqual([['/api/users/a', { method: 'PATCH', body: { is_active: false } }]]);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('adds a cashier and keeps what was typed when the server says no', async () => {
  const user = userEvent.setup();
  render(<ManageCashiers />);
  await user.click(screen.getByRole('button', { name: 'Add cashier' }));
  const form = within(screen.getByRole('dialog'));
  await user.type(form.getByLabelText('Full name'), 'Ben Santos');
  await user.click(form.getByRole('button', { name: 'Use mystore+ben@gmail.com' }));
  apiMock.mockRejectedValueOnce(Object.assign(new Error('This email already has an account. Use a different email.'), { status: 409 }));
  await user.click(form.getByRole('button', { name: 'Add cashier' }));
  expect(await form.findByRole('alert')).toHaveTextContent('already has an account');
  expect(form.getByLabelText('Full name')).toHaveValue('Ben Santos');
  await user.click(form.getByRole('button', { name: 'Add cashier' }));
  expect(await screen.findByRole('dialog', { name: 'Ben was added' })).toHaveTextContent('mystore+ben@gmail.com');
});

it('writes safe suggestions and messages', () => {
  expect(ownerInboxEmail('my.store+old@gmail.com', 'José Cruz')).toBe('my.store+jose@gmail.com');
  expect(ownerInboxEmail('me@yahoo.com', 'Ana')).toBeNull();
  expect(ownerInboxEmail('me@gmail.com', '')).toBeNull();
  expect(new Set(Array.from({ length: 50 }, easyPassword)).size).toBeGreaterThan(45);
  expect(askOwnerText('')).not.toContain('email');
});
