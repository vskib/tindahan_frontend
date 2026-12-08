import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { generateMock } = vi.hoisted(() => ({ generateMock: vi.fn() }));
vi.mock('../utils/generateUserGuidePdf.js', () => ({ generateUserGuidePdf: generateMock }));
vi.mock('../auth/AuthContext.jsx', () => ({
  useAuth: () => ({ status: 'anon', message: null, retry: vi.fn() }),
}));

import Landing from './Landing.jsx';

describe('Landing user guide download', () => {
  beforeEach(() => {
    generateMock.mockReset();
  });

  it('shows a loading state while the guide is being generated', async () => {
    let finishGeneration;
    generateMock.mockReturnValue(new Promise((resolve) => { finishGeneration = resolve; }));
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);

    expect(screen.getAllByText('TindaFlow')).toHaveLength(2);
    expect(screen.queryByText('Che’s Tindahan')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Download User Guide (PDF)' }));

    const loadingButton = screen.getByRole('button', { name: 'Preparing PDF…' });
    expect(loadingButton).toBeDisabled();
    finishGeneration();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Download User Guide (PDF)' })).toBeEnabled());
  });

  it('shows a clear error if generating the guide fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    generateMock.mockRejectedValue(new Error('PDF generation failed'));
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'Download User Guide (PDF)' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The user guide could not be downloaded. Please try again.');
    vi.restoreAllMocks();
  });
});
