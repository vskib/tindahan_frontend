import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/supabase.js', () => ({ supabase: { auth: {} }, setRememberSession: vi.fn() }));

import { knownCashiers, saveCashier, saveStaff } from '../lib/knownCashiers.js';
import { ForgotPassword } from './PasswordReset.jsx';

const owner = { id: 'o', full_name: 'Che Cruz', role: 'owner', is_active: true, email: 'owner@store.test' };
const janna = { id: 'j', full_name: 'Janna Reyes', role: 'cashier', is_active: true, email: 'janna@store.test' };
const ben = { id: 'b', full_name: 'Ben Santos', role: 'cashier', is_active: true, email: 'ben@store.test' };
const open = (email) => render(<MemoryRouter initialEntries={[{ pathname: '/', state: email ? { email } : null }]}><ForgotPassword /></MemoryRouter>);
const message = () => screen.getByText(/Nakalimutan ko po/);
const asCashier = (user) => user.click(screen.getByRole('button', { name: 'I am a cashier' }));
beforeEach(() => { window.localStorage.clear(); window.localStorage.setItem('tindahan.lastAccount', owner.email); });

it("puts the only cashier's email in the message, not the owner's saved one", async () => {
  saveStaff([owner, janna, { ...ben, is_active: false }]);
  const user = userEvent.setup();
  open();
  expect(screen.getByLabelText('Email')).toHaveValue(owner.email);
  await asCashier(user);
  expect(message()).toHaveTextContent('Si Janna po ito.');
  expect(message()).toHaveTextContent(janna.email);
  expect(message()).not.toHaveTextContent(owner.email);
});

it('asks which cashier when there are more', async () => {
  saveStaff([owner, janna, ben]);
  const user = userEvent.setup();
  open();
  await asCashier(user);
  expect(screen.queryByText(/Nakalimutan ko po/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Ben Santos' }));
  expect(message()).toHaveTextContent(ben.email);
});

it('knows the cashier from the email typed on the sign-in page', () => {
  saveStaff([owner, janna, ben]);
  open('Janna@store.test ');
  expect(message()).toHaveTextContent(janna.email);
});

it('lets the cashier type the email on a device that knows no cashiers', async () => {
  const user = userEvent.setup();
  open();
  await asCashier(user);
  expect(message()).not.toHaveTextContent('@');
  await user.type(screen.getByLabelText('Your cashier email'), janna.email);
  expect(message()).toHaveTextContent(janna.email);
});

it('updates a changed email and saves nothing when Remember me is off', () => {
  saveCashier(janna, 'old@store.test');
  saveCashier(janna, janna.email);
  expect(knownCashiers()).toEqual([{ id: 'j', full_name: 'Janna Reyes', email: janna.email }]);
  window.localStorage.clear();
  saveStaff([owner, janna]);
  expect(knownCashiers()).toEqual([]);
});
