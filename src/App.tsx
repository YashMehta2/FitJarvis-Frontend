import { type FormEvent, useEffect, useState } from 'react';
import {
  deleteAccount,
  exportMyData,
  fetchMe,
  login,
  logout,
  signup,
  type UserPublic,
} from './api/auth';
import { ApiError } from './api/client';
import { fetchHealth, type HealthResponse } from './api/health';

type HealthState =
  { kind: 'loading' } | { kind: 'ok'; data: HealthResponse } | { kind: 'error'; message: string };

type AuthMode = 'login' | 'signup';

export function App() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });
  const [user, setUser] = useState<UserPublic | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then((data) => setHealth({ kind: 'ok', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Unable to reach backend';
        setHealth({ kind: 'error', message });
      });

    fetchMe(controller.signal)
      .then((me) => setUser(me))
      .catch(() => {
        if (!controller.signal.aborted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAuthChecking(false);
        }
      });

    return () => controller.abort();
  }, []);

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);
    setAccountMessage(null);
    setAuthBusy(true);

    try {
      const signedInUser =
        mode === 'signup'
          ? await signup(email.trim(), password)
          : await login(email.trim(), password);
      setUser(signedInUser);
      setPassword('');
    } catch (error) {
      if (error instanceof ApiError) {
        setAuthError(error.message);
      } else {
        setAuthError('Unable to complete request. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    setAccountError(null);
    setAccountMessage(null);
    try {
      await logout();
    } finally {
      setUser(null);
      setDeletePassword('');
    }
  }

  async function handleExport() {
    setAccountError(null);
    setAccountMessage(null);
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'fitjarvis-export.json';
      anchor.click();
      URL.revokeObjectURL(url);
      setAccountMessage('Export downloaded.');
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Export failed');
    }
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccountError(null);
    setAccountMessage(null);
    try {
      await deleteAccount(deletePassword);
      setUser(null);
      setDeletePassword('');
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Account deletion failed');
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <h1 className="brand-title">FitJarvis</h1>
            <p className="brand-subtitle">Voice-friendly fitness, nutrition &amp; pantry coach</p>
          </div>
          <div className="header-actions">
            {health.kind === 'loading' && (
              <span className="status-badge status-badge--loading">API Checking...</span>
            )}
            {health.kind === 'ok' && (
              <span className="status-badge status-badge--ok">API Connected</span>
            )}
            {health.kind === 'error' && (
              <span className="status-badge status-badge--error">API Offline</span>
            )}
            {user && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleLogout()}
              >
                Log out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="app-main" id="main-content">
        <div className="panel-grid">
          {authChecking ? (
            <section className="card" aria-label="Checking session">
              <h2 className="card-title">Checking session...</h2>
              <p className="meta-list">Verifying your secure cookie session.</p>
            </section>
          ) : user ? (
            <>
              <section className="card" aria-labelledby="account-heading">
                <h2 className="card-title" id="account-heading">
                  Signed In
                </h2>
                <div className="meta-list">
                  <p>
                    Email: <strong>{user.email}</strong>
                  </p>
                  <p>
                    Account ID: <strong>{user.id}</strong>
                  </p>
                </div>
                {accountMessage && (
                  <p className="feedback feedback--ok" role="status">
                    {accountMessage}
                  </p>
                )}
                {accountError && (
                  <p className="feedback feedback--error" role="alert">
                    {accountError}
                  </p>
                )}
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void handleExport()}
                  >
                    Export My Data
                  </button>
                </div>
              </section>

              <section className="card" aria-labelledby="delete-account-heading">
                <h2 className="card-title" id="delete-account-heading">
                  Delete Account
                </h2>
                <p className="meta-list">
                  Permanently deletes your account and all saved records. Enter your password to
                  confirm.
                </p>
                <form className="form-stack" onSubmit={(e) => void handleDeleteAccount(e)}>
                  <div className="field">
                    <label className="field-label" htmlFor="delete-password">
                      Confirm password
                    </label>
                    <input
                      id="delete-password"
                      className="field-input"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-danger">
                    Delete Account Permanently
                  </button>
                </form>
              </section>
            </>
          ) : (
            <section className="card" aria-labelledby="auth-heading">
              <div className="auth-header">
                <h2 className="card-title" id="auth-heading">
                  {mode === 'login' ? 'Log in to FitJarvis' : 'Create your FitJarvis account'}
                </h2>
                <div className="tab-group" role="group" aria-label="Authentication mode">
                  <button
                    type="button"
                    className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
                    aria-pressed={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setAuthError(null);
                    }}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className={`btn ${mode === 'signup' ? 'btn-primary' : 'btn-secondary'}`}
                    aria-pressed={mode === 'signup'}
                    onClick={() => {
                      setMode('signup');
                      setAuthError(null);
                    }}
                  >
                    Sign up
                  </button>
                </div>
              </div>

              {authError && (
                <p className="feedback feedback--error" role="alert">
                  {authError}
                </p>
              )}

              <form className="form-stack" onSubmit={(e) => void handleAuthSubmit(e)}>
                <div className="field">
                  <label className="field-label" htmlFor="auth-email">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    className="field-input"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="auth-password">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    className="field-input"
                    type="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    minLength={mode === 'signup' ? 8 : 1}
                    maxLength={128}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
                  />
                  {mode === 'signup' && (
                    <span className="field-hint" id="password-hint">
                      Use at least 8 characters.
                    </span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={authBusy}>
                  {authBusy ? 'Submitting...' : mode === 'signup' ? 'Create account' : 'Log in'}
                </button>
              </form>
            </section>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <p>
            Health disclaimer: FitJarvis is for informational and self-tracking purposes only and is
            not medical advice.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
