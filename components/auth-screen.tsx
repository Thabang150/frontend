'use client';

import { ArrowUpRight, CircleAlert, CircleCheck, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from './auth-provider';
import { ApiError, isNetworkError, requestPasswordReset } from '../lib/api';

type Theme = 'dark' | 'light';
type AuthMode = 'login' | 'register' | 'forgot-password';
const EMAIL_PATTERN = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;

function getAuthErrorMessage(error: unknown, mode: 'login' | 'register') {
  if (isNetworkError(error)) {
    return 'TMTR20 could not be reached. Check your connection and try again.';
  }

  if (error instanceof ApiError) {
    if (error.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
      return mode === 'login' ? 'Email or password is incorrect.' : 'Unable to verify your account. Please try again.';
    }
    if (error.code === 'ACCOUNT_INACTIVE') {
      return 'This account is inactive. Please contact support.';
    }
    if (error.code === 'EMAIL_ALREADY_REGISTERED' && mode === 'register') {
      return 'An account with this email already exists.';
    }
    if (error.status >= 500) {
      return 'TMTR20 is temporarily unavailable. Please try again shortly.';
    }
    if (error.code === 'VALIDATION_ERROR') {
      return 'Check the information you entered and try again.';
    }
  }

  return 'We could not complete sign-in. Please try again.';
}

function getRecoveryErrorMessage(error: unknown) {
  if (isNetworkError(error)) {
    return 'TMTR20 could not be reached. Check your connection and try again.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'Too many requests. Please wait a few minutes before trying again.';
  }
  if (error instanceof ApiError && error.status >= 500) {
    return 'TMTR20 is temporarily unavailable. Please try again shortly.';
  }
  return 'We could not submit your request. Please try again.';
}

export function FloatingOrbs() {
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

export function AuthScreen({
  sessionNotice,
  onRetrySession,
}: {
  sessionNotice?: string;
  onRetrySession?: () => void;
}) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');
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

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
    setRecoveryMessage('');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');

    const email = form.email.trim();
    const name = form.name.trim();
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      setError('Enter a valid email address of 254 characters or fewer.');
      return;
    }
    if (mode === 'register' && (name.length < 2 || name.length > 100)) {
      setError('Name must be between 2 and 100 characters.');
      return;
    }
    if (
      mode !== 'forgot-password' &&
      (form.password.length > 128 || (mode === 'register' && form.password.length < 8))
    ) {
      setError(
        mode === 'register'
          ? 'Password must be between 8 and 128 characters.'
          : 'Password must be 128 characters or fewer.',
      );
      return;
    }

    setSubmitting(true);

    try {
      if (mode === 'forgot-password') {
        const response = await requestPasswordReset(email);
        setRecoveryMessage(response.message);
      } else if (mode === 'login') {
        await login({ email, password: form.password });
      } else {
        await register({ name, email, password: form.password });
      }
    } catch (cause) {
      setError(
        mode === 'forgot-password'
          ? getRecoveryErrorMessage(cause)
          : getAuthErrorMessage(cause, mode),
      );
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
                {mode === 'login'
                  ? 'Welcome back'
                  : mode === 'register'
                    ? 'Create your account'
                    : 'Recover your password'}
              </h2>
              <p className="login-panel-description">
                {mode === 'login'
                  ? 'Sign in to continue to your analytics.'
                  : mode === 'register'
                    ? 'Set up your access to TMTR20 Analytics.'
                    : 'Enter your email and we will send instructions if an account matches.'}
              </p>
            </div>

            {sessionNotice && (
              <p className="login-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span>{sessionNotice}</span>
                {onRetrySession && (
                  <button className="login-retry" type="button" onClick={onRetrySession}>
                    Try again
                  </button>
                )}
              </p>
            )}

            {mode === 'forgot-password' && recoveryMessage ? (
              <div className="login-form" role="status">
                <p className="login-success">
                  <CircleCheck size={17} aria-hidden="true" />
                  <span>{recoveryMessage}</span>
                </p>
                <button className="login-submit" type="button" onClick={() => changeMode('login')}>
                  <span>Return to sign in</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </button>
              </div>
            ) : (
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
                      minLength={2}
                      maxLength={100}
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
                    maxLength={254}
                    value={form.email}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, email: event.target.value }))
                    }
                  />
                </div>

                {mode !== 'forgot-password' && (
                  <div className="login-field">
                    <label htmlFor="tmtr20-password">Password</label>
                    <div className="login-password-wrap">
                      <input
                        id="tmtr20-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                        minLength={mode === 'register' ? 8 : undefined}
                        maxLength={128}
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
                )}

                {error && (
                  <p className="login-error" role="alert">
                    <CircleAlert size={16} aria-hidden="true" />
                    {error}
                  </p>
                )}

                <button className="login-submit" type="submit" disabled={submitting} aria-busy={submitting}>
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : mode === 'login'
                        ? 'Sign in'
                        : mode === 'register'
                          ? 'Create account'
                          : 'Send instructions'}
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </button>
              </form>
            )}

            {mode === 'login' && (
              <p className="login-mode-switch">
                <button type="button" disabled={submitting} onClick={() => changeMode('forgot-password')}>
                  Forgot password?
                </button>
              </p>
            )}
            {mode !== 'forgot-password' && (
              <p className="login-mode-switch">
                {mode === 'login' ? 'New to TMTR20?' : 'Already have an account?'}{' '}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}
                >
                  {mode === 'login' ? 'Create an account' : 'Sign in'}
                </button>
              </p>
            )}
            {mode === 'forgot-password' && !recoveryMessage && (
              <p className="login-mode-switch">
                <button type="button" disabled={submitting} onClick={() => changeMode('login')}>
                  Return to sign in
                </button>
              </p>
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
