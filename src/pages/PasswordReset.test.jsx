import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { auth } = vi.hoisted(() => ({ auth: { verifyOtp: vi.fn(), updateUser: vi.fn(), resetPasswordForEmail: vi.fn() } }));
vi.mock('../lib/supabase.js', () => ({ supabase: { auth }, setRememberSession: vi.fn() }));

import { knownCashiers, saveCashier, saveStaff } from '../lib/knownCashiers.js';
import { ForgotPassword, ResetPassword } from './PasswordReset.jsx';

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

const openReset = () => render(<MemoryRouter initialEntries={['/reset-password?token_hash=abc']}><Routes><Route path="/reset-password" element={<ResetPassword />} /><Route path="/" element={<p>Signed in</p>} /></Routes></MemoryRouter>);
const savePassword = () => { fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'bagong-password' } }); fireEvent.click(screen.getByRole('button', { name: 'Save password' })); };

it('uses the emailed link only when the new password is saved, and only once', async () => {
  auth.verifyOtp.mockReset().mockResolvedValue({ error: null });
  auth.updateUser.mockReset().mockResolvedValueOnce({ error: { code: 'same_password' } }).mockResolvedValue({ error: null });
  openReset();
  expect(auth.verifyOtp).not.toHaveBeenCalled();
  savePassword();
  expect(await screen.findByRole('alert')).toHaveTextContent('already your password');
  savePassword();
  expect(await screen.findByText('Signed in')).toBeInTheDocument();
  expect(auth.verifyOtp).toHaveBeenCalledExactlyOnceWith({ token_hash: 'abc', type: 'recovery' });
});

it('explains an old link', async () => {
  auth.verifyOtp.mockReset().mockResolvedValue({ error: { code: 'otp_expired', status: 403 } });
  auth.updateUser.mockReset();
  openReset();
  savePassword();
  expect(await screen.findByText('This link no longer works')).toBeInTheDocument();
  expect(auth.updateUser).not.toHaveBeenCalled();
});

it('says when the email sender is not set up', async () => {
  auth.resetPasswordForEmail.mockResolvedValue({ error: { code: 'email_address_not_authorized', status: 400 } });
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Email me the link' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('cannot send emails yet');
});

it('updates a changed email and saves nothing when Remember me is off', () => {
  saveCashier(janna, 'old@store.test');
  saveCashier(janna, janna.email);
  expect(knownCashiers()).toEqual([{ id: 'j', full_name: 'Janna Reyes', email: janna.email }]);
  window.localStorage.clear();
  saveStaff([owner, janna]);
  expect(knownCashiers()).toEqual([]);
});
