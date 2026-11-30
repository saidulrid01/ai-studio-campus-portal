'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import AfmcLogo from '@/components/AfmcLogo';
import { clearBackHistory, useAppTheme, useSubViewBack } from '@/lib/appSettings';
import { DEMO_CREDENTIALS, signInUser, type UserRole } from '@/lib/auth';

/**
 * Clean White AFMC Sign-In Screen:
 * - Corner Admin Panel button only
 * - High centered AFMC Logo + Armed Forces Medical College
 * - Clean Student Sign In (User ID + Password with Eye icon toggle, zero Sign Up clutter)
 */
export default function SignInCard() {
  const router = useRouter();
  const [theme] = useAppTheme();
  const [role, setRole] = useState<UserRole>('student');
  const [userId, setUserId] = useState(DEMO_CREDENTIALS.student.userId);
  const [password, setPassword] = useState(DEMO_CREDENTIALS.student.password);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = role === 'admin';

  function switchRole(nextRole: UserRole) {
    setRole(nextRole);
    setUserId(DEMO_CREDENTIALS[nextRole].userId);
    setPassword(DEMO_CREDENTIALS[nextRole].password);
    setError('');
  }

  useSubViewBack(isAdmin, () => switchRole('student'), 20);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInUser(userId, password, role);
      clearBackHistory();
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setSubmitting(false);
    }
  }

  return (
    <main className="mobile-viewport-bg" data-theme={theme}>
      <div className="mobile-app-frame kit-white-signin-frame">
        <div className="welcome-top-corner is-end">
          <button
            type="button"
            className="corner-admin-pill"
            onClick={() => switchRole(isAdmin ? 'student' : 'admin')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>{isAdmin ? 'Student Sign In' : 'Admin Panel'}</span>
          </button>
        </div>

        <div className="kit-white-brand">
          <AfmcLogo size="lg" />
          <h1 className="kit-white-title">Armed Forces Medical College</h1>
        </div>

        <section className="kit-white-card" aria-label="Sign In Form">
          <h2 className="kit-white-card-title">
            {isAdmin ? 'Admin Sign In' : 'Student Sign In'}
          </h2>

          <form onSubmit={handleSubmit} className="signin-form" noValidate>
            <div className="field">
              <label htmlFor="user-id">{isAdmin ? 'Admin ID' : 'Student ID'}</label>
              <div className="kit-input-wrap">
                <span className="kit-input-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <input
                  id="user-id"
                  name="userId"
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder={isAdmin ? 'admin@afmc.edu.bd' : 'AFMC-26-001'}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="kit-input-wrap">
                <span className="kit-input-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="icon-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}

            <button type="submit" className="btn-primary kit-pill-btn" disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
