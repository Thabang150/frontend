'use client';

import { ArrowUpRight, CircleAlert, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from './auth-provider';

type Theme = 'dark' | 'light';

function FloatingOrbs() {
  const [burst, setBurst] = useState<{ orb: number; key: number } | null>(null);
  const burstKey = useRef(0);
  const burstTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
    },
    [],
  );

  function activateOrb(orb: number) {
    if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
    const key = ++burstKey.current;
    setBurst({ orb, key });
    burstTimer.current = window.setTimeout(() => {
      setBurst((active) => (active?.key === key ? null : active));
      burstTimer.current = null;
    }, 600);
  }

  return (
    <div className="login-orb-field" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => {
        const orb = index + 1;
        return (
          <button
            className="login-orb"
            key={orb}
            type="button"
            tabIndex={-1}
            aria-label="Interact with background light"
            onClick={() => activateOrb(orb)}
          >
            {burst?.orb === orb && <span key={burst.key} className="login-orb-ripple" />}
          </button>
        );
      })}
    </div>
  );
}

export function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem('tmtr20-auth-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
    } catch {
      // Theme persistence is optional when browser storage is unavailable.
    }
  }, []);

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      window.localStorage.setItem('tmtr20-auth-theme', nextTheme);
    } catch {
      // The selected theme still applies for this visit.
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
      } else {
        await register({ name: form.name, email: form.email, password: form.password });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to authenticate');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="tmtr-auth" data-theme={theme}>
      <FloatingOrbs />
      <div className="login-layout">
        <header className="login-header">
          <div className="login-wordmark" aria-label="TMTR20 Analytics">
            <img src="/TMTR20-double-infinity.png" alt="" />
            <span className="login-wordmark-name">TMTR20</span>
            <span className="login-wordmark-divider" aria-hidden="true" />
            <span className="login-wordmark-product">ANALYTICS</span>
          </div>
          <button
            className="login-theme-toggle"
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-pressed={theme === 'light'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === 'dark' ? 'Light appearance' : 'Dark appearance'}</span>
          </button>
        </header>

        <main className="login-main">
          <section className="login-copy" aria-labelledby="login-headline">
            <p className="login-eyebrow">BUSINESS INTELLIGENCE</p>
            <h1 id="login-headline">Clarity behind every decision.</h1>
            <p className="login-description">
              Understand your digital performance. Identify opportunities. Make better decisions.
            </p>
          </section>

          <section className="login-panel" aria-labelledby="login-title">
            <div className="login-panel-heading">
              <p className="login-panel-kicker">SECURE ACCESS</p>
              <h2 id="login-title">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="login-panel-description">
                {mode === 'login'
                  ? 'Sign in to continue to your analytics.'
                  : 'Set up your access to TMTR20 Analytics.'}
              </p>
            </div>

            <form className="login-form" onSubmit={handleSubmit} aria-busy={submitting}>
              {mode === 'register' && (
                <div className="login-field">
                  <label htmlFor="tmtr20-name">Full name</label>
                  <input
                    id="tmtr20-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    required
                    value={form.name}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </div>
              )}

              <div className="login-field">
                <label htmlFor="tmtr20-email">Email address</label>
                <input
                  id="tmtr20-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  required
                  value={form.email}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </div>

              <div className="login-field">
                <label htmlFor="tmtr20-password">Password</label>
                <div className="login-password-wrap">
                  <input
                    id="tmtr20-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                    minLength={8}
                    required
                    value={form.password}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                  <button
                    className="login-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="login-error" role="alert">
                  <CircleAlert size={16} aria-hidden="true" />
                  {error}
                </p>
              )}

              <button className="login-submit" type="submit" disabled={submitting} aria-busy={submitting}>
                <span>{submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}</span>
                <ArrowUpRight size={18} aria-hidden="true" />
              </button>
            </form>

            <p className="login-mode-switch">
              {mode === 'login' ? 'New to TMTR20?' : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => setMode((current) => (current === 'login' ? 'register' : 'login'))}
              >
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </section>
        </main>

        <footer className="login-footer">
          <span>© {new Date().getFullYear()} TMTR20 Analytics</span>
          <span className="login-footer-note">BUSINESS PERFORMANCE, MADE CLEAR</span>
        </footer>
      </div>
    </div>
  );
}
