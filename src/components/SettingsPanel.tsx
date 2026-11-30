'use client';

import { useState, type FormEvent } from 'react';
import {
  getStoredPasswordForUser,
  updatePasswordForUser,
  type SessionUser,
} from '@/lib/auth';
import {
  useAppLanguage,
  useAppTheme,
  useGeminiConfig,
  useNotificationsToggle,
  useSubViewBack,
} from '@/lib/appSettings';
import { testGeminiApiKey } from '@/lib/campusAiEngine';
import type { StudentRecord } from '@/lib/campusData';

interface SettingsPanelProps {
  session: SessionUser;
  studentRecord?: StudentRecord | null;
  onSignOut: () => void;
  onOpenExamResults?: () => void;
  onOpenDocuments?: () => void;
}

type SettingsSubView = 'menu' | 'account' | 'security' | 'ai_api' | 'help' | 'about';

/**
 * UI Kit Profile & Settings View (Screens #4 + #12 from reference kit):
 * - Curved Royal Blue header wave + centered Portrait Avatar (Admin-managed for students)
 * - Clean chevron menu rows: Account Settings, Notifications Switch, Dark Mode Switch, Language (EN/BN), Privacy & Security, Help, About, Log Out
 */
export default function SettingsPanel({
  session,
  studentRecord,
  onSignOut,
  onOpenExamResults,
  onOpenDocuments,
}: SettingsPanelProps) {
  const [lang, setLang] = useAppLanguage();
  const [theme, setTheme] = useAppTheme();
  const [notifEnabled, setNotifEnabled] = useNotificationsToggle();
  const { apiKey: savedApiKey, locked: apiLocked, saveAndLock, unlock, clear: clearApiKey } =
    useGeminiConfig();
  const bn = lang === 'bn';
  const isAdmin = session.role === 'admin';

  const [subView, setSubView] = useState<SettingsSubView>('menu');
  const [showPassword, setShowPassword] = useState(false);
  const [apiInput, setApiInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [apiStatusMsg, setApiStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useSubViewBack(subView !== 'menu', () => setSubView('menu'));
  const [activePassword, setActivePassword] = useState(() =>
    getStoredPasswordForUser(session.userId, session.role)
  );
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwdMsg(null);
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdMsg({
        ok: false,
        text: bn ? 'নতুন পাসওয়ার্ড দুটি মেলেনি।' : 'New passwords do not match.',
      });
      return;
    }
    const res = updatePasswordForUser({
      userId: session.userId,
      role: session.role,
      currentPassword: currentPwd,
      newPassword: newPwd,
    });
    if (!res.ok) {
      setPwdMsg({
        ok: false,
        text: bn ? 'বর্তমান পাসওয়ার্ড ভুল অথবা কমপক্ষে ৪ অক্ষর দিন।' : res.error,
      });
      return;
    }
    setActivePassword(newPwd.trim());
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setPwdMsg({
      ok: true,
      text: bn ? 'পাসওয়ার্ড আপডেট করা হয়েছে!' : 'Password updated successfully!',
    });
  }

  // SUBVIEW: Account Settings
  if (subView === 'account') {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{bn ? 'অ্যাকাউন্ট তথ্য' : 'Account Settings'}</h2>
          </div>

          <div className="profile-inline-head">
            <img
              src={studentRecord?.photoUrl || '/cadets/cadet-m1.jpg'}
              alt={studentRecord?.name ?? 'AFMC User'}
              className="profile-avatar-sm"
            />
            <div>
              <strong>
                {isAdmin ? 'AFMC Chief Administrator' : studentRecord?.name ?? 'AFMC Cadet'}
              </strong>
              <span className="doc-meta-line">{session.userId}</span>
            </div>
          </div>

          <div className="modal-grid">
            <div className="info-box">
              <span>{bn ? 'ইউজারনেম / আইডি' : 'Username / ID'}</span>
              <strong>{session.userId}</strong>
            </div>
            <div className="info-box">
              <span>{bn ? 'অ্যাক্সেস রোল' : 'Role'}</span>
              <strong>{isAdmin ? 'Administrator' : 'Cadet / Student'}</strong>
            </div>
            {!isAdmin && studentRecord && (
              <>
                <div className="info-box">
                  <span>{bn ? 'ব্যাচ ও বিভাগ' : 'Batch & Dept'}</span>
                  <strong>
                    {studentRecord.batchLabel ?? 'Batch 2026'} · {studentRecord.department}
                  </strong>
                </div>
                <div className="info-box">
                  <span>{bn ? 'ফলাফল ও উপস্থিতি' : 'GPA & Attendance'}</span>
                  <strong>
                    GPA {(studentRecord.gpa ?? 3.5).toFixed(2)} ({studentRecord.resultStatus ?? 'Pass'}) ·{' '}
                    {studentRecord.attendancePct}%
                  </strong>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    );
  }

  // SUBVIEW: Privacy & Security
  if (subView === 'security') {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{bn ? 'পাসওয়ার্ড ও নিরাপত্তা' : 'Privacy & Security'}</h2>
          </div>

          <div className="password-display-box">
            <div>
              <span className="parent-label">{bn ? 'ইউজারনেম' : 'Username'}</span>
              <strong>{session.userId}</strong>
            </div>
            <div>
              <span className="parent-label">{bn ? 'পাসওয়ার্ড' : 'Password'}</span>
              <code className="password-code">{showPassword ? activePassword : '••••••••'}</code>
            </div>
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

          <form className="doc-upload-form" onSubmit={handlePasswordSubmit}>
            <h4>{bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}</h4>
            <div className="doc-form-grid">
              <input
                type="password"
                placeholder={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder={bn ? 'নতুন পাসওয়ার্ড' : 'New password'}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                required
              />
              <input
                type="password"
                placeholder={bn ? 'পুনরায় নতুন পাসওয়ার্ড' : 'Confirm password'}
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary">
                {bn ? 'সেভ করুন' : 'Update Password'}
              </button>
            </div>
            {pwdMsg && <p className={pwdMsg.ok ? 'doc-feedback' : 'error-banner'}>{pwdMsg.text}</p>}
          </form>
        </section>
      </div>
    );
  }

  // SUBVIEW: Admin AFMC AI API Key + Lock
  if (subView === 'ai_api' && isAdmin) {
    const handleLockApiKey = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const candidate = apiInput.trim() || savedApiKey.trim();
      if (!candidate) return;
      setTestingApi(true);
      setApiStatusMsg(null);
      try {
        const result = await testGeminiApiKey(candidate);
        if (result.ok) {
          saveAndLock(candidate);
          setApiInput(candidate);
          setApiStatusMsg({
            ok: true,
            text: bn
              ? `API Key ভেরিফাই ও লক করা হয়েছে (${result.model})!`
              : `API Key verified & locked (${result.model})!`,
          });
        } else {
          setApiStatusMsg({
            ok: false,
            text: result.error,
          });
        }
      } finally {
        setTestingApi(false);
      }
    };

    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{bn ? 'AFMC AI API সেটিংস' : 'AFMC AI API'}</h2>
            {apiLocked && (
              <span className="status-pill badge-success">🔒 {bn ? 'লক করা' : 'Locked'}</span>
            )}
          </div>

          <form className="doc-upload-form" onSubmit={handleLockApiKey}>
            <div className="kit-input-wrap">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiLocked ? savedApiKey : apiInput}
                onChange={(e) => setApiInput(e.target.value)}
                placeholder="Paste API Key..."
                disabled={apiLocked}
                required
              />
              <button
                type="button"
                className="icon-eye-btn"
                onClick={() => setShowApiKey((prev) => !prev)}
                aria-label={showApiKey ? 'Hide key' : 'Show key'}
              >
                {showApiKey ? (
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

            {apiLocked ? (
              <div className="review-actions-row">
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={() => {
                    setApiInput(savedApiKey);
                    unlock();
                    setApiStatusMsg(null);
                  }}
                >
                  🔓 {bn ? 'আনলক' : 'Unlock'}
                </button>
                <button
                  type="button"
                  className="action-btn is-reject"
                  onClick={() => {
                    clearApiKey();
                    setApiInput('');
                    setApiStatusMsg(null);
                  }}
                >
                  {bn ? 'রিমুভ' : 'Clear'}
                </button>
              </div>
            ) : (
              <button type="submit" className="btn-primary" disabled={testingApi}>
                {testingApi
                  ? bn
                    ? 'যাচাই হচ্ছে...'
                    : 'Verifying...'
                  : bn
                    ? 'ভেরিফাই ও লক করুন'
                    : 'Verify & Lock API Key'}
              </button>
            )}

            {apiStatusMsg && (
              <p className={apiStatusMsg.ok ? 'doc-feedback' : 'error-banner'}>
                {apiStatusMsg.text}
              </p>
            )}
          </form>
        </section>
      </div>
    );
  }

  // SUBVIEW: Help & About
  if (subView === 'help' || subView === 'about') {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <h3 className="panel-title">
            {subView === 'help' ? 'AFMC Academic Support' : 'AFMC Campus Portal v2.4'}
          </h3>
          <p className="panel-subtitle">
            {subView === 'help'
              ? 'AFMC Academic Registrar Office · Dhaka Cantonment'
              : 'Armed Forces Medical College'}
          </p>
        </section>
      </div>
    );
  }

  // ROOT PROFILE & SETTINGS VIEW (Matches Screen #4 Profile + Screen #12 Settings)
  return (
    <div className="admin-stack">
      {/* Screen #4 Curved Royal Blue Header + Centered Circular Photo Avatar */}
      <section className="kit-profile-card">
        <div className="kit-profile-wave" aria-hidden="true" />
        <div className="kit-profile-avatar-wrap">
          <img
            src={studentRecord?.photoUrl || '/cadets/cadet-m1.jpg'}
            alt={studentRecord?.name ?? 'AFMC User'}
            className="kit-profile-avatar"
          />
        </div>
        <h2 className="kit-profile-name">
          {isAdmin ? 'AFMC Administrator' : studentRecord?.name ?? 'AFMC Cadet'}
        </h2>
        <p className="kit-profile-email">{session.userId}</p>
      </section>

      {/* Screen #4 & #12 Clean Chevron Settings List */}
      <section className="kit-settings-list" aria-label="Settings Options">
        <button type="button" className="kit-setting-row" onClick={() => setSubView('account')}>
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <span>{bn ? 'অ্যাকাউন্ট সেটিংস' : 'Account Settings'}</span>
          </div>
          <span className="kit-setting-chevron">›</span>
        </button>

        {onOpenExamResults && (
          <button type="button" className="kit-setting-row" onClick={onOpenExamResults}>
            <div className="kit-setting-left">
              <span className="kit-setting-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </span>
              <span>{bn ? 'পরীক্ষার ফলাফল' : 'My Exam Results'}</span>
            </div>
            <span className="kit-setting-chevron">›</span>
          </button>
        )}

        {onOpenDocuments && (
          <button type="button" className="kit-setting-row" onClick={onOpenDocuments}>
            <div className="kit-setting-left">
              <span className="kit-setting-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3" />
                </svg>
              </span>
              <span>{bn ? 'ডকুমেন্টস ও ফাইল' : 'Documents & Files'}</span>
            </div>
            <span className="kit-setting-chevron">›</span>
          </button>
        )}

        <div className="kit-setting-row">
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <span>{bn ? 'নোটিফিকেশন অ্যালার্ট' : 'Notifications'}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifEnabled}
            aria-label="Toggle Notifications"
            className={`kit-switch ${notifEnabled ? 'is-on' : ''}`}
            onClick={() => setNotifEnabled(!notifEnabled)}
          >
            <span className="kit-switch-thumb" />
          </button>
        </div>

        <div className="kit-setting-row">
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            </span>
            <span>{bn ? 'ডার্ক মোড (Dark Mode)' : 'Dark Mode'}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label="Toggle Dark Mode"
            className={`kit-switch ${theme === 'dark' ? 'is-on' : ''}`}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <span className="kit-switch-thumb" />
          </button>
        </div>

        <button
          type="button"
          className="kit-setting-row"
          onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
        >
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </span>
            <span>{bn ? 'ভাষা (Language)' : 'Language'}</span>
          </div>
          <div className="kit-setting-right-val">
            <span>{lang === 'bn' ? 'বাংলা' : 'English'}</span>
            <span className="kit-setting-chevron">›</span>
          </div>
        </button>

        <button type="button" className="kit-setting-row" onClick={() => setSubView('security')}>
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <span>{bn ? 'পাসওয়ার্ড ও নিরাপত্তা' : 'Privacy & Security'}</span>
          </div>
          <span className="kit-setting-chevron">›</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            className="kit-setting-row"
            onClick={() => {
              setApiInput(savedApiKey);
              setApiStatusMsg(null);
              setSubView('ai_api');
            }}
          >
            <div className="kit-setting-left">
              <span className="kit-setting-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                </svg>
              </span>
              <span>{bn ? 'AFMC AI API কী' : 'AFMC AI API Key'}</span>
            </div>
            <div className="kit-setting-right-val">
              <span>{apiLocked ? '🔒 Locked' : savedApiKey ? 'Active' : 'Setup'}</span>
              <span className="kit-setting-chevron">›</span>
            </div>
          </button>
        )}

        <button type="button" className="kit-setting-row" onClick={() => setSubView('help')}>
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" />
              </svg>
            </span>
            <span>{bn ? 'সহায়তা কেন্দ্র' : 'Help & Support'}</span>
          </div>
          <span className="kit-setting-chevron">›</span>
        </button>

        <button type="button" className="kit-setting-row" onClick={() => setSubView('about')}>
          <div className="kit-setting-left">
            <span className="kit-setting-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            </span>
            <span>{bn ? 'অ্যাপ সম্পর্কে' : 'About App'}</span>
          </div>
          <span className="kit-setting-chevron">›</span>
        </button>
      </section>

      <button type="button" className="kit-logout-pill" onClick={onSignOut}>
        {bn ? 'লগ আউট' : 'Log Out'}
      </button>
    </div>
  );
}
