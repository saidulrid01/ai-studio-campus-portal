'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminDashboard, { type AdminTab } from '@/components/AdminDashboard';
import AfmcLogo from '@/components/AfmcLogo';
import AiAssistantBubble from '@/components/AiAssistantBubble';
import ExamResults from '@/components/ExamResults';
import SettingsPanel from '@/components/SettingsPanel';
import StudentDashboard, { type StudentTab } from '@/components/StudentDashboard';
import StudentDatabase from '@/components/StudentDatabase';
import {
  PORTAL_LABELS,
  clearBackHistory,
  useAppLanguage,
  useAppTheme,
  useNavDepthBack,
  useSubViewBack,
} from '@/lib/appSettings';
import { clearSession, type SessionUser } from '@/lib/auth';
import { fetchLiveCampusSnapshot } from '@/lib/campusApi';
import type { LiveSnapshot, NoticeItem } from '@/lib/campusData';
import {
  getUnseenNoticeIds,
  markNoticesSeen,
  triggerNativePushNotification,
} from '@/lib/notifications';

interface DashboardShellProps {
  session: SessionUser;
}

type DrawerPage = 'home' | 'database' | 'exams' | 'settings';

interface NavLocation {
  drawerPage: DrawerPage;
  adminTab: AdminTab;
  studentTab: StudentTab;
}

const ROOT_NAV_LOCATION: NavLocation = {
  drawerPage: 'home',
  adminTab: 'live',
  studentTab: 'attendance',
};

/** Mobile-first AFMC Shell with Slide Drawer, Settings (EN/BN + Account), Push Toast Alerts & Floating AI. */
export default function DashboardShell({ session }: DashboardShellProps) {
  const router = useRouter();
  const isAdmin = session.role === 'admin';
  const [lang] = useAppLanguage();
  const [theme] = useAppTheme();
  const t = PORTAL_LABELS[lang];
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [navState, setNavState] = useState<{
    loc: NavLocation;
    trail: NavLocation[];
    resetKey: number;
  }>({
    loc: ROOT_NAV_LOCATION,
    trail: [],
    resetKey: 0,
  });
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [pushToast, setPushToast] = useState<NoticeItem | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const { loc, trail, resetKey: navResetKey } = navState;
  const drawerPage = loc.drawerPage;
  const adminTab = loc.adminTab;
  const studentTab = loc.studentTab;

  const navigateTo = useCallback(
    (partialNext: Partial<NavLocation>, resetChild = true) => {
      setNavState((prev) => {
        const current = prev.loc;
        const target: NavLocation = {
          drawerPage: partialNext.drawerPage ?? current.drawerPage,
          adminTab: partialNext.adminTab ?? current.adminTab,
          studentTab: partialNext.studentTab ?? current.studentTab,
        };
        const isSame =
          target.drawerPage === current.drawerPage &&
          (target.drawerPage !== 'home' ||
            (isAdmin ? target.adminTab === current.adminTab : target.studentTab === current.studentTab));
        if (isSame) {
          return resetChild ? { ...prev, resetKey: prev.resetKey + 1 } : prev;
        }
        const targetIsRoot =
          target.drawerPage === 'home' &&
          (isAdmin ? target.adminTab === 'live' : target.studentTab === 'attendance');
        return {
          loc: target,
          trail: targetIsRoot ? [] : [...prev.trail, current],
          resetKey: prev.resetKey,
        };
      });
    },
    [isAdmin]
  );

  const handleShellBack = useCallback(() => {
    setNavState((prev) => {
      if (prev.trail.length === 0) {
        return { loc: ROOT_NAV_LOCATION, trail: [], resetKey: prev.resetKey };
      }
      return {
        loc: prev.trail[prev.trail.length - 1],
        trail: prev.trail.slice(0, -1),
        resetKey: prev.resetKey,
      };
    });
  }, []);

  useNavDepthBack(trail.length, handleShellBack, 10);
  useSubViewBack(drawerOpen, () => setDrawerOpen(false), 45);
  // Lowest root guard: shows Exit confirmation on final Back; a second Back while open exits.
  useSubViewBack(!exitConfirmOpen, () => setExitConfirmOpen(true), 1);

  function handleConfirmExit() {
    setExitConfirmOpen(false);
    const nativeBridge = (
      window as Window & { AfmcNative?: { exitApp?: () => void } }
    ).AfmcNative;
    if (nativeBridge?.exitApp) {
      nativeBridge.exitApp();
      return;
    }
    window.close();
    handleSignOut();
  }

  const handleSnapshot = useCallback((data: LiveSnapshot) => {
    setSnapshot(data);
    const unseen = getUnseenNoticeIds(data.notices.map((n) => n.id));
    if (unseen.length > 0) {
      const newest = data.notices.find((n) => n.id === unseen[0]);
      if (newest) {
        setPushToast(newest);
        triggerNativePushNotification(newest.title, newest.message);
      }
      markNoticesSeen(unseen);
    }
  }, []);

  const loadSnapshot = useCallback(async () => {
    const data = await fetchLiveCampusSnapshot();
    handleSnapshot(data);
  }, [handleSnapshot]);

  useEffect(() => {
    loadSnapshot();
    const timer = window.setInterval(loadSnapshot, 4000);
    return () => window.clearInterval(timer);
  }, [loadSnapshot]);

  function handleSignOut() {
    clearBackHistory();
    clearSession();
    router.replace('/');
  }

  const activeStudentRecord = !isAdmin
    ? snapshot?.students.find(
        (s) => s.id.toLowerCase() === session.userId.trim().toLowerCase()
      ) ?? snapshot?.students[0] ?? null
    : null;

  const studentDisplayName = activeStudentRecord?.name ?? session.userId;

  const headerTitle =
    drawerPage === 'settings'
      ? t.settingsTitle
      : drawerPage === 'database'
        ? t.databaseTitle
        : drawerPage === 'exams'
          ? t.examsTitle
          : isAdmin
            ? t.adminTitle
            : studentDisplayName;

  return (
    <div className="mobile-viewport-bg" data-theme={theme}>
      <div className="mobile-app-frame">
        {/* In-App Mobile Push Notification Banner */}
        {pushToast && (
          <div className="push-toast-banner" role="status">
            <button
              type="button"
              className="push-toast-body"
              onClick={() => {
                setPushToast(null);
                navigateTo({
                  drawerPage: 'home',
                  ...(isAdmin ? { adminTab: 'notices' } : { studentTab: 'notices' }),
                });
              }}
            >
              <strong>🔔 {pushToast.title}</strong>
              <span>{pushToast.message}</span>
            </button>
            <button
              type="button"
              className="push-toast-close"
              onClick={() => setPushToast(null)}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* Sticky Mobile App Header with Slide Drawer Trigger */}
        <header className="mobile-appbar">
          <div className="mobile-appbar-left">
            <button
              type="button"
              className="drawer-toggle-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
            <AfmcLogo size="sm" />
            <div>
              <h1 className="appbar-title">{headerTitle}</h1>
              {(isAdmin || drawerPage !== 'home') && (
                <p className="appbar-subtitle">{session.userId}</p>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable App Content */}
        <main className="mobile-scroll-body">
          {drawerPage === 'settings' ? (
            <SettingsPanel
              key={`settings-${navResetKey}`}
              session={session}
              studentRecord={activeStudentRecord}
              onSignOut={handleSignOut}
              onOpenExamResults={() => navigateTo({ drawerPage: 'exams' })}
              onOpenDocuments={() => {
                loadSnapshot();
                navigateTo({ drawerPage: 'database' });
              }}
            />
          ) : drawerPage === 'database' && snapshot ? (
            <StudentDatabase
              key={`db-${navResetKey}`}
              students={snapshot.students}
              role={session.role}
              currentUserId={session.userId}
              onSnapshotUpdate={handleSnapshot}
              onOpenExamResults={() => navigateTo({ drawerPage: 'exams' })}
            />
          ) : drawerPage === 'exams' && snapshot ? (
            <ExamResults
              role={session.role}
              currentUserId={session.userId}
              students={snapshot.students}
              examResults={snapshot.examResults}
              onSnapshotUpdate={handleSnapshot}
            />
          ) : isAdmin ? (
            <AdminDashboard
              key={`admin-${adminTab}-${navResetKey}`}
              activeTab={adminTab}
              currentUserId={session.userId}
              onChangeTab={(tab) => navigateTo({ drawerPage: 'home', adminTab: tab })}
              onSnapshotUpdate={handleSnapshot}
            />
          ) : (
            <StudentDashboard
              key={`student-${studentTab}-${navResetKey}`}
              studentId={session.userId}
              activeTab={studentTab}
              onChangeTab={(tab) => navigateTo({ drawerPage: 'home', studentTab: tab })}
              onSnapshotUpdate={handleSnapshot}
            />
          )}
        </main>

        {/* Floating AFMC AI Bubble (hidden on Profile screen so Log Out is never overlapped) */}
        {drawerPage !== 'settings' && (
          <AiAssistantBubble role={session.role} userId={session.userId} />
        )}

        {/* Slide-Out Drawer Menu */}
        {drawerOpen && (
          <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
            <aside
              className="slide-drawer"
              aria-label="AFMC Slide Menu"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="drawer-header">
                <AfmcLogo size="sm" />
                <div>
                  <strong>{t.drawerTitle}</strong>
                  <span>{isAdmin ? t.drawerAdmin : t.drawerCadet}</span>
                </div>
              </div>

              <div className="drawer-menu">
                <button
                  type="button"
                  className={`drawer-item ${drawerPage === 'home' ? 'is-active' : ''}`}
                  onClick={() => {
                    navigateTo({ drawerPage: 'home' }, false);
                    setDrawerOpen(false);
                  }}
                >
                  {t.navDashboard}
                </button>

                <button
                  type="button"
                  className={`drawer-item ${drawerPage === 'database' ? 'is-active' : ''}`}
                  onClick={() => {
                    loadSnapshot();
                    navigateTo({ drawerPage: 'database' }, false);
                    setDrawerOpen(false);
                  }}
                >
                  {t.navDatabase}
                </button>

                {!isAdmin && (
                  <button
                    type="button"
                    className={`drawer-item ${
                      drawerPage === 'home' && studentTab === 'canteen' ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      navigateTo({ drawerPage: 'home', studentTab: 'canteen' }, false);
                      setDrawerOpen(false);
                    }}
                  >
                    {t.tabCanteen}
                  </button>
                )}

                <button
                  type="button"
                  className={`drawer-item ${drawerPage === 'exams' ? 'is-active' : ''}`}
                  onClick={() => {
                    loadSnapshot();
                    navigateTo({ drawerPage: 'exams' }, false);
                    setDrawerOpen(false);
                  }}
                >
                  {t.navExams}
                </button>

                <button
                  type="button"
                  className={`drawer-item ${drawerPage === 'settings' ? 'is-active' : ''}`}
                  onClick={() => {
                    navigateTo({ drawerPage: 'settings' }, false);
                    setDrawerOpen(false);
                  }}
                >
                  {t.navSettings}
                </button>
              </div>

              <div className="drawer-footer">
                <button
                  type="button"
                  className="btn-outline-sm"
                  style={{ width: '100%' }}
                  onClick={() => {
                    navigateTo({ drawerPage: 'settings' }, false);
                    setDrawerOpen(false);
                  }}
                >
                  {t.tabProfile} · {t.signOut} →
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Android-Style Bottom Navigation Bar */}
        <nav className="mobile-bottom-nav" aria-label="Bottom Navigation">
          {isAdmin ? (
            <>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && adminTab === 'live' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', adminTab: 'live' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
                <span>{t.tabLiveFeed}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && adminTab === 'classes' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', adminTab: 'classes' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="14" rx="2" />
                  <path d="M8 21h8M12 18v3" />
                </svg>
                <span>{t.tabClasses}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'database' ? 'is-active' : ''}`}
                onClick={() => {
                  loadSnapshot();
                  navigateTo({ drawerPage: 'database' });
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>{t.tabDatabase}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && adminTab === 'notices' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', adminTab: 'notices' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>{t.tabNotices}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'settings' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'settings' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{t.tabProfile}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && studentTab === 'attendance' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', studentTab: 'attendance' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
                </svg>
                <span>{t.tabAttendance}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && studentTab === 'library' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', studentTab: 'library' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                <span>{t.tabLibrary}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && studentTab === 'canteen' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', studentTab: 'canteen' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                </svg>
                <span>{t.tabCanteen}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'home' && studentTab === 'notices' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'home', studentTab: 'notices' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>{t.tabNotices}</span>
              </button>
              <button
                type="button"
                className={`bottom-nav-btn ${drawerPage === 'settings' ? 'is-active' : ''}`}
                onClick={() => navigateTo({ drawerPage: 'settings' })}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>{t.tabProfile}</span>
              </button>
            </>
          )}
        </nav>

        {/* Clean Root Exit Confirmation Dialog on Final Back Press */}
        {exitConfirmOpen && (
          <div
            className="exit-confirm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-confirm-title"
            onClick={() => setExitConfirmOpen(false)}
          >
            <div className="exit-confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="exit-confirm-badge" aria-hidden="true">
                <AfmcLogo size="sm" />
              </div>
              <h2 id="exit-confirm-title" className="exit-confirm-title">
                {lang === 'bn' ? 'অ্যাপ থেকে বের হতে চান?' : 'Exit AFMC App?'}
              </h2>
              <p className="exit-confirm-text">
                {lang === 'bn'
                  ? 'হ্যাঁ চাপুন অথবা আবার ব্যাক চাপলে অ্যাপ বন্ধ হয়ে যাবে।'
                  : 'Tap Yes to exit, or press Back again to close.'}
              </p>
              <div className="exit-confirm-actions">
                <button
                  type="button"
                  className="btn-outline-sm exit-cancel-btn"
                  onClick={() => setExitConfirmOpen(false)}
                >
                  {lang === 'bn' ? 'না, থাকুন' : 'Cancel'}
                </button>
                <button
                  type="button"
                  className="btn-primary exit-yes-btn"
                  onClick={handleConfirmExit}
                >
                  {lang === 'bn' ? 'হ্যাঁ, বের হোন' : 'Yes, Exit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
