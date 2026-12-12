import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import { authLink, readAuthLink } from '../lib/authLink.js';
import Modal from './Modal.jsx';
import { reminderText } from './UtangReminder.jsx';
import VoidSale from './VoidSale.jsx';

const sale = { id: 's1', total_centavos: 4500, payment_method: 'cash' };
beforeEach(() => { apiMock.mockReset(); apiMock.mockResolvedValue({ data: {} }); });

describe('void form', () => {
  it('lets the owner void with a reason', async () => {
    const user = userEvent.setup(); const done = vi.fn();
    render(<VoidSale sale={sale} isOwner onVoided={done} />);
    const button = screen.getByRole('button', { name: 'Void sale' });
    expect(button).toBeDisabled();
    expect(screen.queryByLabelText('Owner’s PIN')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Wrong item' }));
    await user.click(screen.getByRole('checkbox'));
    await user.click(button);
    expect(apiMock).toHaveBeenCalledWith('/api/sales/s1/void', { method: 'POST', body: { reason: 'Wrong item', refund_method: 'cash', restock: false } });
    expect(done).toHaveBeenCalled();
  });

  it('asks a cashier for the owner’s PIN, and clears a wrong one', async () => {
    const user = userEvent.setup(); const done = vi.fn();
    apiMock.mockRejectedValue(Object.assign(new Error('That PIN is not correct.'), { status: 422 }));
    render(<VoidSale sale={sale} isOwner={false} onVoided={done} />);
    await user.type(screen.getByLabelText('Reason'), 'Mali');
    expect(screen.getByRole('button', { name: 'Void sale' })).toBeDisabled();
    await user.type(screen.getByLabelText('Owner’s PIN'), '12ab34');
    expect(screen.getByLabelText('Owner’s PIN')).toHaveValue('1234');
    await user.click(screen.getByRole('button', { name: 'Void sale' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That PIN is not correct.');
    expect(screen.getByLabelText('Owner’s PIN')).toHaveValue('');
    expect(done).not.toHaveBeenCalled();
  });
});

it('keeps the cursor in the box being typed in inside a popup', async () => {
  const user = userEvent.setup();
  function Form() {
    const [b, setB] = useState('');
    return <Modal title="T" onClose={() => {}}><input aria-label="A" /><input aria-label="B" value={b} onChange={(e) => setB(e.target.value)} /></Modal>;
  }
  render(<Form />);
  expect(screen.getByLabelText('A')).toHaveFocus();
  await user.click(screen.getByLabelText('B'));
  await user.keyboard('Purok 3');
  expect(screen.getByLabelText('B')).toHaveValue('Purok 3');
});

it('writes a Utang reminder with the store, balance and date', () => {
  const text = reminderText({ name: 'Aling Nena', balance: 45050, store: 'Sample Store', day: '2026-12-12' });
  expect(text).toContain('Aling Nena');
  expect(text).toContain('Sample Store');
  expect(text).toContain('₱450.50 as of Dec 12, 2026');
});

describe('password reset links', () => {
  it.each([
    ['#/pos', undefined], ['', undefined], ['#/login', undefined],
    ['#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery', { access_token: 'a.b.c', refresh_token: 'r1' }],
    ['#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', { expired: true }],
  ])('reads %s', (hash, expected) => {
    window.history.replaceState(null, '', `/${hash}`);
    readAuthLink();
    if (expected) { expect(authLink()).toEqual(expected); expect(window.location.hash).toBe('#/reset-password'); }
    else { expect(authLink()).toBeNull(); expect(window.location.hash).toBe(hash); }
  });
});
