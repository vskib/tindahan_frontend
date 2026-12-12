import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const owner = vi.hoisted(() => ({ OWNER_NAME: '', OWNER_PHONE: '' }));
vi.mock('../lib/storeOwner.js', () => owner);
import Privacy from './Privacy.jsx';

const open = () => { window.scrollTo = vi.fn(); return render(<MemoryRouter><Privacy /></MemoryRouter>); };

it('can be read in Tagalog and English, with the same number of parts', async () => {
  open();
  const parts = screen.getAllByRole('heading').length;
  expect(screen.getByRole('heading', { name: 'Ano ang sine-save namin' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('heading', { name: 'What we save' })).toBeInTheDocument();
  expect(screen.getAllByRole('heading')).toHaveLength(parts);
});

it('says to visit the store until a phone number is set', () => {
  const { unmount } = open();
  expect(screen.getByText('Pumunta sa tindahan at hanapin ang may-ari.')).toBeInTheDocument();
  unmount();
  owner.OWNER_PHONE = '0917 123 4567';
  open();
  expect(screen.getByRole('link', { name: '0917 123 4567' })).toHaveAttribute('href', 'tel:09171234567');
});
