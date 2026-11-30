'use client';

import { useEffect, useRef, useState } from 'react';

export type AppLanguage = 'en' | 'bn';
export type AppTheme = 'light' | 'dark';

const LANG_STORAGE_KEY = 'afmc_portal_language_v1';
const THEME_STORAGE_KEY = 'afmc_portal_theme_v1';
const NOTIF_STORAGE_KEY = 'afmc_portal_notif_v1';
const GEMINI_KEY_STORAGE = 'afmc_gemini_api_key_v1';
const GEMINI_LOCK_STORAGE = 'afmc_gemini_api_locked_v1';
const LANG_EVENT = 'afmc-language-change';
const THEME_EVENT = 'afmc-theme-change';
const NOTIF_EVENT = 'afmc-notif-change';
const GEMINI_EVENT = 'afmc-gemini-change';

interface BackStackEntry {
  id: symbol;
  layerOrder: number;
  seq: number;
  onBack: () => void;
}

const subViewStack: BackStackEntry[] = [];
let seqCounter = 0;
let listenersAttached = false;
let pushedHistoryDepth = 0;
let lastPushedPath = '';
let ignoreNextPop = false;
let historySyncScheduled = false;

function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function popHighestPriorityEntry(): boolean {
  if (subViewStack.length === 0) return false;
  let bestIdx = 0;
  for (let i = 1; i < subViewStack.length; i++) {
    const candidate = subViewStack[i];
    const best = subViewStack[bestIdx];
    if (
      candidate.layerOrder > best.layerOrder ||
      (candidate.layerOrder === best.layerOrder && candidate.seq > best.seq)
    ) {
      bestIdx = i;
    }
  }
  const [top] = subViewStack.splice(bestIdx, 1);
  if (top) {
    top.onBack();
    return true;
  }
  return false;
}

function scheduleBrowserHistorySync() {
  if (typeof window === 'undefined' || isCapacitorNative() || historySyncScheduled) return;
  historySyncScheduled = true;
  window.setTimeout(() => {
    historySyncScheduled = false;
    if (isCapacitorNative()) return;
    const target = subViewStack.length;
    const currentPath = window.location.pathname;
    if (lastPushedPath && currentPath !== lastPushedPath) {
      pushedHistoryDepth = target;
      lastPushedPath = target > 0 ? currentPath : '';
      return;
    }
    if (target > pushedHistoryDepth) {
      lastPushedPath = currentPath;
      const toPush = target - pushedHistoryDepth;
      for (let i = 0; i < toPush; i++) {
        window.history.pushState({ afmcSubView: true, depth: pushedHistoryDepth + i + 1 }, '');
      }
      pushedHistoryDepth = target;
    } else if (target < pushedHistoryDepth) {
      const toRewind = pushedHistoryDepth - target;
      pushedHistoryDepth = target;
      if (target === 0) lastPushedPath = '';
      ignoreNextPop = true;
      window.history.go(-toRewind);
    }
  }, 0);
}

function ensureBackListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  (window as Window & { __afmcHandleBack?: () => boolean }).__afmcHandleBack = () => {
    const handled = popHighestPriorityEntry();
    if (handled && !isCapacitorNative()) {
      scheduleBrowserHistorySync();
    }
    return handled;
  };

  window.addEventListener('popstate', () => {
    if (ignoreNextPop) {
      ignoreNextPop = false;
      return;
    }
    if (pushedHistoryDepth > 0) {
      pushedHistoryDepth -= 1;
    }
    popHighestPriorityEntry();
    scheduleBrowserHistorySync();
  });
}

if (typeof window !== 'undefined') {
  ensureBackListeners();
}

/** Clear tracked back stack entries during route transitions before replacing history. */
export function clearBackHistory(): void {
  subViewStack.length = 0;
  pushedHistoryDepth = 0;
  lastPushedPath = '';
  ignoreNextPop = false;
  historySyncScheduled = false;
}

/** Register an active modal, sub-view, or drawer layer for Android & Browser Back navigation. */
export function useSubViewBack(
  active: boolean,
  onBack: () => void,
  layerOrder = 20
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    ensureBackListeners();
    const id = Symbol('subview');
    subViewStack.push({
      id,
      layerOrder,
      seq: ++seqCounter,
      onBack: () => onBackRef.current(),
    });
    scheduleBrowserHistorySync();

    return () => {
      const idx = subViewStack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        subViewStack.splice(idx, 1);
      }
      scheduleBrowserHistorySync();
    };
  }, [active, layerOrder]);
}

/** Maintain exact multi-step Back trail entries synced with top-level shell navigation depth. */
export function useNavDepthBack(
  depth: number,
  onBack: () => void,
  layerOrder = 10
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const depthIdsRef = useRef<symbol[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    ensureBackListeners();
    const currentIds = depthIdsRef.current;

    if (depth > currentIds.length) {
      const toAdd = depth - currentIds.length;
      for (let i = 0; i < toAdd; i++) {
        const id = Symbol('navstep');
        currentIds.push(id);
        subViewStack.push({
          id,
          layerOrder,
          seq: ++seqCounter,
          onBack: () => {
            const pos = depthIdsRef.current.indexOf(id);
            if (pos !== -1) {
              depthIdsRef.current.splice(pos, 1);
            }
            onBackRef.current();
          },
        });
      }
      scheduleBrowserHistorySync();
    } else if (depth < currentIds.length) {
      const removed = currentIds.splice(depth);
      for (const id of removed) {
        const idx = subViewStack.findIndex((item) => item.id === id);
        if (idx !== -1) {
          subViewStack.splice(idx, 1);
        }
      }
      scheduleBrowserHistorySync();
    }
  }, [depth, layerOrder]);

  useEffect(() => {
    return () => {
      const leftover = depthIdsRef.current.splice(0);
      if (leftover.length === 0) return;
      for (const id of leftover) {
        const idx = subViewStack.findIndex((item) => item.id === id);
        if (idx !== -1) {
          subViewStack.splice(idx, 1);
        }
      }
      scheduleBrowserHistorySync();
    };
  }, []);
}

/** Read persisted UI language ('en' or 'bn'), defaulting safely to English. */
export function getStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    return raw === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

/** Save language preference and notify all mounted AFMC portal components immediately. */
export function setStoredLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent<AppLanguage>(LANG_EVENT, { detail: lang }));
}

/** Subscribe any component to live English / বাংলা language switching without reload. */
export function useAppLanguage(): [AppLanguage, (lang: AppLanguage) => void] {
  const [lang, setLang] = useState<AppLanguage>('en');

  useEffect(() => {
    setLang(getStoredLanguage());
    const handler = (event: Event) => {
      const custom = event as CustomEvent<AppLanguage>;
      if (custom.detail === 'en' || custom.detail === 'bn') {
        setLang(custom.detail);
      } else {
        setLang(getStoredLanguage());
      }
    };
    window.addEventListener(LANG_EVENT, handler);
    return () => window.removeEventListener(LANG_EVENT, handler);
  }, []);

  const updateLang = (next: AppLanguage) => {
    setLang(next);
    setStoredLanguage(next);
  };

  return [lang, updateLang];
}

/** Read persisted Dark/Light UI theme preference. */
export function getStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function setStoredTheme(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent<AppTheme>(THEME_EVENT, { detail: theme }));
}

export function useAppTheme(): [AppTheme, (theme: AppTheme) => void] {
  const [theme, setTheme] = useState<AppTheme>('light');

  useEffect(() => {
    setTheme(getStoredTheme());
    const handler = (event: Event) => {
      const custom = event as CustomEvent<AppTheme>;
      if (custom.detail === 'dark' || custom.detail === 'light') {
        setTheme(custom.detail);
      } else {
        setTheme(getStoredTheme());
      }
    };
    window.addEventListener(THEME_EVENT, handler);
    return () => window.removeEventListener(THEME_EVENT, handler);
  }, []);

  const updateTheme = (next: AppTheme) => {
    setTheme(next);
    setStoredTheme(next);
  };

  return [theme, updateTheme];
}

export function getStoredNotificationsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(NOTIF_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function useNotificationsToggle(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(getStoredNotificationsEnabled());
    const handler = (event: Event) => {
      const custom = event as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setEnabled(custom.detail);
      } else {
        setEnabled(getStoredNotificationsEnabled());
      }
    };
    window.addEventListener(NOTIF_EVENT, handler);
    return () => window.removeEventListener(NOTIF_EVENT, handler);
  }, []);

  const toggle = (next: boolean) => {
    setEnabled(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NOTIF_STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore
      }
      window.dispatchEvent(new CustomEvent<boolean>(NOTIF_EVENT, { detail: next }));
    }
  };

  return [enabled, toggle];
}

export function getStoredGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function isGeminiKeyLocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GEMINI_LOCK_STORAGE) === 'locked';
  } catch {
    return false;
  }
}

export function saveAndLockGeminiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GEMINI_KEY_STORAGE, apiKey.trim());
    window.localStorage.setItem(GEMINI_LOCK_STORAGE, 'locked');
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent(GEMINI_EVENT));
}

export function unlockGeminiKey(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GEMINI_LOCK_STORAGE);
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent(GEMINI_EVENT));
}

export function clearStoredGeminiKey(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    window.localStorage.removeItem(GEMINI_LOCK_STORAGE);
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent(GEMINI_EVENT));
}

/** Reactive Admin-configured Gemini API key & lock state synced across Settings & AI Portal. */
export function useGeminiConfig() {
  const [apiKey, setApiKey] = useState('');
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const sync = () => {
      setApiKey(getStoredGeminiKey());
      setLocked(isGeminiKeyLocked() && Boolean(getStoredGeminiKey()));
    };
    sync();
    window.addEventListener(GEMINI_EVENT, sync);
    return () => window.removeEventListener(GEMINI_EVENT, sync);
  }, []);

  return {
    apiKey,
    locked,
    saveAndLock: saveAndLockGeminiKey,
    unlock: unlockGeminiKey,
    clear: clearStoredGeminiKey,
  };
}

export const PORTAL_LABELS: Record<
  AppLanguage,
  {
    adminTitle: string;
    studentTitle: string;
    databaseTitle: string;
    examsTitle: string;
    settingsTitle: string;
    signOut: string;
    drawerTitle: string;
    drawerAdmin: string;
    drawerCadet: string;
    navDashboard: string;
    navDatabase: string;
    navExams: string;
    navSettings: string;
    tabLiveFeed: string;
    tabClasses: string;
    tabDatabase: string;
    tabExams: string;
    tabNotices: string;
    tabAttendance: string;
    tabLibrary: string;
    tabCanteen: string;
    tabProfile: string;
    hubTitle: string;
    cadetsLabel: string;
    passLabel: string;
    pendingDocsLabel: string;
    batchFoldersTitle: string;
    batchFoldersSub: string;
  }
> = {
  en: {
    adminTitle: 'AFMC Admin',
    studentTitle: 'AFMC Student',
    databaseTitle: 'Student Database',
    examsTitle: 'Exam Results',
    settingsTitle: 'Profile & Settings',
    signOut: 'Log Out',
    drawerTitle: 'AFMC Portal',
    drawerAdmin: 'Admin Access',
    drawerCadet: 'Cadet Access',
    navDashboard: 'Home Hub',
    navDatabase: 'Student Database',
    navExams: 'Exam Results',
    navSettings: 'Profile & Settings',
    tabLiveFeed: 'Home',
    tabClasses: 'Classes',
    tabDatabase: 'Database',
    tabExams: 'Exams',
    tabNotices: 'Notices',
    tabAttendance: 'Home',
    tabLibrary: 'Library',
    tabCanteen: 'Canteen',
    tabProfile: 'Profile',
    hubTitle: 'AFMC Admin',
    cadetsLabel: 'Cadets',
    passLabel: 'Pass',
    pendingDocsLabel: 'Pending',
    batchFoldersTitle: 'Student Database',
    batchFoldersSub: '',
  },
  bn: {
    adminTitle: 'AFMC অ্যাডমিন',
    studentTitle: 'AFMC শিক্ষার্থী',
    databaseTitle: 'শিক্ষার্থী ডাটাবেস',
    examsTitle: 'পরীক্ষার ফলাফল',
    settingsTitle: 'প্রোফাইল ও সেটিংস',
    signOut: 'লগ আউট',
    drawerTitle: 'AFMC পোর্টাল',
    drawerAdmin: 'অ্যাডমিন অ্যাক্সেস',
    drawerCadet: 'ক্যাডেট অ্যাক্সেস',
    navDashboard: 'হোম হাব',
    navDatabase: 'শিক্ষার্থী ডাটাবেস',
    navExams: 'পরীক্ষার রেজাল্ট',
    navSettings: 'প্রোফাইল ও সেটিংস',
    tabLiveFeed: 'হোম',
    tabClasses: 'ক্লাস',
    tabDatabase: 'ডাটাবেস',
    tabExams: 'পরীক্ষা',
    tabNotices: 'নোটিশ',
    tabAttendance: 'হোম',
    tabLibrary: 'লাইব্রেরি',
    tabCanteen: 'ক্যান্টিন',
    tabProfile: 'প্রোফাইল',
    hubTitle: 'AFMC অ্যাডমিন',
    cadetsLabel: 'ক্যাডেট',
    passLabel: 'পাস',
    pendingDocsLabel: 'পেন্ডিং',
    batchFoldersTitle: 'শিক্ষার্থী ডাটাবেস',
    batchFoldersSub: '',
  },
};
