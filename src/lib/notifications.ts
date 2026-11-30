'use client';

const SEEN_KEY = 'afmc_seen_notice_ids_v1';
const PUSH_PREF_KEY = 'afmc_push_enabled_v1';

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getPushEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (!isPushSupported()) return true; // In-app mobile toast still works
  try {
    return (
      window.localStorage.getItem(PUSH_PREF_KEY) !== 'false' &&
      Notification.permission !== 'denied'
    );
  } catch {
    return true;
  }
}

export async function requestMobilePushPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!isPushSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    try {
      window.localStorage.setItem(PUSH_PREF_KEY, result === 'granted' ? 'true' : 'false');
    } catch {
      // Ignore storage restrictions in private/custom webviews
    }
    return result === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export function triggerNativePushNotification(title: string, body: string): void {
  if (!isPushSupported()) return;
  try {
    if (Notification.permission === 'granted') {
      new Notification(`📢 AFMC: ${title}`, {
        body,
        icon: '/afmc-logo.svg',
        tag: `afmc-notice-${Date.now()}`,
      });
    }
  } catch {
    // Some mobile webviews disallow direct new Notification() without SW
  }
}

export function getUnseenNoticeIds(noticeIds: string[]): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    if (!raw) {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(noticeIds));
      return [];
    }
    const seen = new Set(JSON.parse(raw) as string[]);
    return noticeIds.filter((id) => !seen.has(id));
  } catch {
    return [];
  }
}

export function markNoticesSeen(noticeIds: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    const existing = raw ? (JSON.parse(raw) as string[]) : [];
    const merged = Array.from(new Set([...existing, ...noticeIds])).slice(-100);
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage errors
  }
}
