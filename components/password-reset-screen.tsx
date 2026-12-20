'use client';

import { ArrowUpRight, CircleAlert, CircleCheck, Moon, Sun } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ApiError, clearStoredSession, isNetworkError, resetPassword } from '../lib/api';
import { FloatingOrbs } from './auth-screen';

type Theme = 'dark' | 'light';

function getResetErrorMessage(error: unknown) {
  if (isNetworkError(error)) {
    return 'TMTR20 could not be reached. Check your connection and try again.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'Too many attempts. Please wait a few minutes before trying again.';
  }
  if (error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN') {
    return 'This reset link is invalid, expired or has already been used. Request a new one to continue.';
  }
  if (error instanceof ApiError && error.status >= 500) {
    return 'TMTR20 is temporarily unavailable. Please try again shortly.';
  }
  return 'We could not reset your password. Check your details and try again.';
}

export function PasswordResetScreen() {
  const resetToken = useRef<string | null>(null);
  const tokenCaptured = useRef(false);
  const [tokenReady, setTokenReady] = useState(false);
  const [tokenAvailable, setTokenAvailable] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem('tmtr20-auth-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
    } catch {
      // Theme persistence is optional when browser storage is unavailable.
    }

    if (!tokenCaptured.current) {
      const url = new URL(window.location.href);
      const fragmentParams = new URLSearchParams(url.hash.slice(1));
      const fragmentToken = fragmentParams.get('token');
      resetToken.current = fragmentToken || url.searchParams.get('token');
      tokenCaptured.current = true;

      if (fragmentToken || url.searchParams.has('token')) {
        url.searchParams.delete('token');
        if (fragmentToken) {
          fragmentParams.delete('token');
          url.hash = fragmentParams.toString();
        }
        window.history.replaceState(
          window.history.state,
          '',
          `${url.pathname}${url.search}${url.hash}`,
        );
      }

      setTokenAvailable(Boolean(resetToken.current));
    }
    setTokenReady(true);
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
    if (submitting) return;
    setError('');

    if (password.length < 8 || password.length > 128) {
      setError('Password must be between 8 and 128 characters.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    const token = resetToken.current;
    if (!token) {
      setTokenAvailable(false);
      setError('This reset link is invalid, expired or has already been used. Request a new one to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await resetPassword(token, password);
      resetToken.current = null;
      setTokenAvailable(false);
      clearStoredSession();
      setPassword('');
      setConfirmation('');
      setSuccessMessage(response.message);
    } catch (cause) {
      setError(getResetErrorMessage(cause));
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
          <section className="login-copy" aria-labelledby="reset-copy-title">
            <p className="login-eyebrow">ACCOUNT SECURITY</p>
            <h1 id="reset-copy-title">Secure access, restored.</h1>
            <p className="login-description">
              Choose a new password to regain access to your TMTR20 analytics workspace.
            </p>
          </section>

          <section className="login-panel" aria-labelledby="reset-title">
            <div className="login-panel-heading">
              <p className="login-panel-kicker">SECURE ACCESS</p>
              <h2 id="reset-title">{successMessage ? 'Password updated' : 'Choose a new password'}</h2>
              <p className="login-panel-description">
                {successMessage
                  ? 'Your password has been changed. Sign in with your new password to continue.'
                  : 'Use a password between 8 and 128 characters.'}
              </p>
            </div>

            {!tokenReady ? (
              <p className="login-panel-description" role="status">Preparing your secure reset link...</p>
            ) : successMessage ? (
              <div className="login-form" role="status">
                <p className="login-success">
                  <CircleCheck size={17} aria-hidden="true" />
                  <span>{successMessage}</span>
                </p>
                <Link className="login-submit" href="/">
                  <span>Return to sign in</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </div>
            ) : tokenAvailable ? (
              <>
                <form className="login-form" onSubmit={handleSubmit} aria-busy={submitting}>
                  <div className="login-field">
                    <label htmlFor="reset-password">New password</label>
                    <input
                      id="reset-password"
                      name="new-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                  <div className="login-field">
                    <label htmlFor="reset-password-confirmation">Confirm new password</label>
                    <input
                      id="reset-password-confirmation"
                      name="new-password-confirmation"
                      type="password"
                      autoComplete="new-password"
                      required
                      maxLength={128}
                      value={confirmation}
                      onChange={(event) => setConfirmation(event.target.value)}
                    />
                  </div>

                  {error && (
                    <p className="login-error" role="alert">
                      <CircleAlert size={16} aria-hidden="true" />
                      {error}
                    </p>
                  )}

                  <button className="login-submit" type="submit" disabled={submitting} aria-busy={submitting}>
                    <span>{submitting ? 'Updating password...' : 'Update password'}</span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </button>
                </form>
                <p className="login-mode-switch">
                  <Link href="/">Return to sign in</Link>
                </p>
              </>
            ) : (
              <div className="login-form">
                <p className="login-error" role="alert">
                  <CircleAlert size={16} aria-hidden="true" />
                  This reset link is missing or invalid. Request a new password reset to continue.
                </p>
                <Link className="login-submit" href="/">
                  <span>Return to sign in</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </div>
            )}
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
