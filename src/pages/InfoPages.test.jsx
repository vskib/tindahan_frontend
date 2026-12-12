import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const owner = vi.hoisted(() => ({ OWNER_NAME: '', OWNER_PHONE: '' }));
vi.mock('../lib/storeOwner.js', () => owner);
import Privacy from './Privacy.jsx';
import Rules from './Rules.jsx';

const open = (pathname, state) => {
  window.scrollTo = vi.fn();
  return render(<MemoryRouter initialEntries={[{ pathname, state }]}><Routes><Route path="/privacy" element={<Privacy />} /><Route path="/rules" element={<Rules />} /></Routes></MemoryRouter>);
};

it.each([
  ['/privacy', 'Ano ang sine-save ng tindahan', 'What the store saves'],
  ['/rules', 'Ang account mo', 'Your account'],
])('%s can be read in Tagalog and English, with the same number of parts', async (path, tagalog, english) => {
  const { container } = open(path);
  const count = () => container.querySelectorAll('main h2, main p').length;
  const parts = count();
  expect(screen.getByRole('heading', { name: tagalog })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('heading', { name: english })).toBeInTheDocument();
  expect(count()).toBe(parts);
});

it('goes from one page to the other and still goes back to where it was opened', async () => {
  open('/rules', { from: '/login' });
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  await userEvent.click(screen.getByRole('link', { name: /Read the Privacy page/ }));
  expect(screen.getByRole('heading', { name: 'What the store saves' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/login');
});

it('says to visit the store until a phone number is set', () => {
  const { unmount } = open('/privacy');
  expect(screen.getByText('Pumunta sa tindahan at hanapin ang may-ari.')).toBeInTheDocument();
  unmount();
  owner.OWNER_PHONE = '0917 123 4567';
  open('/privacy');
  expect(screen.getByRole('link', { name: '0917 123 4567' })).toHaveAttribute('href', 'tel:09171234567');
});
