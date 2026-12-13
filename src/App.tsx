import { useCallback, useEffect, useState } from 'react';
import { fetchHealth, type HealthResponse } from './api/health';

type HealthState =
  { kind: 'loading' } | { kind: 'ok'; data: HealthResponse } | { kind: 'error'; message: string };

export function App() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setHealth({ kind: 'loading' });
    try {
      const data = await fetchHealth(signal);
      setHealth({ kind: 'ok', data });
    } catch (error) {
      if (signal?.aborted) {
        return;
      }
      const message = error instanceof Error ? error.message : 'Unable to reach backend';
      setHealth({ kind: 'error', message });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then((data) => {
        setHealth({ kind: 'ok', data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : 'Unable to reach backend';
        setHealth({ kind: 'error', message });
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <h1 className="brand-title">FitJarvis</h1>
            <p className="brand-subtitle">Voice-friendly fitness, nutrition &amp; pantry coach</p>
          </div>
        </div>
      </header>

      <main className="app-main" id="main-content">
        <div className="panel-grid">
          <section className="card" aria-labelledby="backend-status-heading">
            <h2 className="card-title" id="backend-status-heading">
              Backend Connection
            </h2>

            <div className="status-row" aria-live="polite">
              {health.kind === 'loading' && (
                <span className="status-badge status-badge--loading">Checking API...</span>
              )}
              {health.kind === 'ok' && (
                <span className="status-badge status-badge--ok">
                  Connected ({health.data.status})
                </span>
              )}
              {health.kind === 'error' && (
                <span className="status-badge status-badge--error">Disconnected</span>
              )}
            </div>

            {health.kind === 'ok' && (
              <div className="meta-list">
                <p>
                  Service: <strong>{health.data.service}</strong>
                </p>
                <p>
                  Version: <strong>{health.data.version}</strong>
                </p>
              </div>
            )}

            {health.kind === 'error' && (
              <p className="meta-list" role="alert">
                {health.message}
              </p>
            )}

            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void checkHealth()}
                disabled={health.kind === 'loading'}
              >
                {health.kind === 'loading' ? 'Checking...' : 'Re-check health'}
              </button>
            </div>
          </section>

          <section className="card" aria-labelledby="scaffold-heading">
            <h2 className="card-title" id="scaffold-heading">
              Phase 0 Scaffold Ready
            </h2>
            <ul className="phase-list">
              <li>Mobile-first responsive shell (320px to desktop, portrait &amp; landscape)</li>
              <li>Safe-area insets, dynamic viewport height, and 44px touch targets</li>
              <li>CORS-restricted FastAPI health check verified</li>
            </ul>
          </section>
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
