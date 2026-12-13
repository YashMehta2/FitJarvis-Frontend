import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('App health check', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders connected status when backend /health succeeds', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', service: 'fitjarvis-api', version: '0.1.0' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);

    expect(await screen.findByText(/Connected \(ok\)/i)).toBeInTheDocument();
    expect(screen.getByText('fitjarvis-api')).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });

  it('renders error state and allows retrying when backend /health fails', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'ok', service: 'fitjarvis-api', version: '0.1.0' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<App />);

    expect(await screen.findByText(/Disconnected/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Network down');

    fireEvent.click(screen.getByRole('button', { name: /re-check health/i }));

    await waitFor(() => {
      expect(screen.getByText(/Connected \(ok\)/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
