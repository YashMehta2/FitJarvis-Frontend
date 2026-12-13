import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from './api/client';
import { App } from './App';

describe('App auth and health UI', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setCsrfToken(null);
  });

  it('renders login form when unauthenticated and API is connected', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ status: 'ok', service: 'fitjarvis-api', version: '0.1.0' }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      }
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: 'Authentication required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: 'Authentication required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(
          new Response(JSON.stringify({ csrf_token: 'csrf-123' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    render(<App />);

    expect(await screen.findByText(/API Connected/i)).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /Log in to FitJarvis/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });

  it('signs up a user with CSRF header and shows signed-in view', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ status: 'ok', service: 'fitjarvis-api', version: '0.1.0' }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      }
      if (url.endsWith('/auth/me') || url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: 'Authentication required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.endsWith('/auth/csrf')) {
        return Promise.resolve(
          new Response(JSON.stringify({ csrf_token: 'test-csrf-token' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.endsWith('/auth/signup')) {
        const headers = init?.headers as Record<string, string> | undefined;
        expect(headers?.['X-CSRF-Token']).toBe('test-csrf-token');
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: { id: 1, email: 'user@example.com', created_at: '2026-12-13T12:00:00Z' },
              csrf_token: 'rotated-csrf',
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    render(<App />);

    await screen.findByRole('heading', { name: /Log in to FitJarvis/i });
    fireEvent.click(screen.getByRole('button', { name: /Sign up/i }));

    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Signed In/i })).toBeInTheDocument();
    });
    expect(screen.getByText('user@example.com')).toBeInTheDocument();
  });
});
