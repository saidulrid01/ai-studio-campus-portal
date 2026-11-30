export type UserRole = 'student' | 'admin';

export interface SessionUser {
  userId: string;
  role: UserRole;
  signedInAt: string;
}

export const DEMO_CREDENTIALS: Record<UserRole, { userId: string; password: string }> = {
  student: { userId: 'AFMC-26-001', password: 'student123' },
  admin: { userId: 'admin@afmc.edu.bd', password: 'admin123' },
};

const SESSION_KEY = 'afmc_portal_session';
const USER_PASSWORDS_KEY = 'afmc_user_passwords_v1';

function readCustomPasswords(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(USER_PASSWORDS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Return the active stored password for the signed-in user (custom or default demo). */
export function getStoredPasswordForUser(userId: string, role: UserRole): string {
  const map = readCustomPasswords();
  const key = userId.trim().toLowerCase();
  return map[key] ?? DEMO_CREDENTIALS[role].password;
}

/** Validate current password and persist a new password locally for the active user. */
export function updatePasswordForUser(input: {
  userId: string;
  role: UserRole;
  currentPassword: string;
  newPassword: string;
}): { ok: true } | { ok: false; error: string } {
  const expected = getStoredPasswordForUser(input.userId, input.role);
  if (input.currentPassword !== expected) {
    return { ok: false, error: 'Current password did not match.' };
  }
  const cleanNew = input.newPassword.trim();
  if (cleanNew.length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters.' };
  }

  if (typeof window !== 'undefined') {
    const map = readCustomPasswords();
    map[input.userId.trim().toLowerCase()] = cleanNew;
    try {
      window.localStorage.setItem(USER_PASSWORDS_KEY, JSON.stringify(map));
    } catch {
      return { ok: false, error: 'Unable to save password to local storage.' };
    }
  }
  return { ok: true };
}

/**
 * Client-side sign-in handler.
 * Validates custom saved passwords when set locally and records the active session.
 */
export async function signInUser(
  userId: string,
  password: string,
  role: UserRole
): Promise<SessionUser> {
  if (!userId.trim() || !password.trim()) {
    throw new Error('Please enter both your ID/Email and password.');
  }

  const customMap = readCustomPasswords();
  const customPass = customMap[userId.trim().toLowerCase()];
  if (customPass && password !== customPass) {
    throw new Error('Invalid password for this account.');
  }

  const session: SessionUser = {
    userId: userId.trim(),
    role,
    signedInAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  return session;
}

/** Read the active session from sessionStorage, or return null if signed out. */
export function getSession(): SessionUser | null {
  if (typeof window === 'undefined') return null;

  const raw = window.sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as SessionUser;
    if (!parsed.userId || (parsed.role !== 'student' && parsed.role !== 'admin')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Clear the active session on sign-out. */
export function clearSession(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(SESSION_KEY);
  }
}
