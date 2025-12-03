export type SessionRole = 'user' | 'provider' | 'admin';

const ACCOUNT_KEY_PREFIX = 'auth:account:';
const TOKEN_KEY_PREFIX = 'auth:token:';
const ACTIVE_ROLE_SESSION_KEY = 'auth:activeRole';
const LAST_ROLE_KEY = 'auth:lastRole';

const safeParse = <T>(value: string | null): T | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export const setActiveRole = (role: SessionRole) => {
  try {
    sessionStorage.setItem(ACTIVE_ROLE_SESSION_KEY, role);
    localStorage.setItem(LAST_ROLE_KEY, role);
  } catch {
    // Ignore storage write failures
  }
};

export const getActiveRole = (): SessionRole | null => {
  try {
    return (sessionStorage.getItem(ACTIVE_ROLE_SESSION_KEY) as SessionRole | null) ?? null;
  } catch {
    return null;
  }
};

export const inferRoleFromPath = (): SessionRole | null => {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname || '';
  if (path.startsWith('/provider')) return 'provider';
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/user')) return 'user';
  return null;
};

const resolveRole = (role?: SessionRole): SessionRole | null => {
  if (role) return role;

  const inferred = inferRoleFromPath();
  if (inferred) {
    setActiveRole(inferred);
    return inferred;
  }

  const active = getActiveRole();
  if (active) return active;

  const lastRole = localStorage.getItem(LAST_ROLE_KEY) as SessionRole | null;
  return lastRole ?? null;
};

export const persistSession = <T>(role: SessionRole, account: T, token: string) => {
  try {
    localStorage.setItem(`${ACCOUNT_KEY_PREFIX}${role}`, JSON.stringify(account));
    localStorage.setItem(`${TOKEN_KEY_PREFIX}${role}`, token);
  } catch {
    // Ignore storage write failures
  }
  setActiveRole(role);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:session-updated'));
  }
};

export const getAccount = <T = any>(role?: SessionRole): T | null => {
  const targetRole = resolveRole(role);
  if (!targetRole) return null;
  return safeParse<T>(localStorage.getItem(`${ACCOUNT_KEY_PREFIX}${targetRole}`));
};

export const getToken = (role?: SessionRole): string | null => {
  const targetRole = resolveRole(role);
  if (!targetRole) return null;
  try {
    return localStorage.getItem(`${TOKEN_KEY_PREFIX}${targetRole}`);
  } catch {
    return null;
  }
};

export const clearSession = (role: SessionRole) => {
  try {
    localStorage.removeItem(`${ACCOUNT_KEY_PREFIX}${role}`);
    localStorage.removeItem(`${TOKEN_KEY_PREFIX}${role}`);
  } catch {
    // Ignore storage removal failures
  }

  const active = getActiveRole();
  if (active === role) {
    try {
      sessionStorage.removeItem(ACTIVE_ROLE_SESSION_KEY);
    } catch {
      /* noop */
    }
  }

  if (localStorage.getItem(LAST_ROLE_KEY) === role) {
    const fallbackRole = (['user', 'provider', 'admin'] as SessionRole[])
      .map((r) => ({ r, account: localStorage.getItem(`${ACCOUNT_KEY_PREFIX}${r}`) }))
      .find((entry) => !!entry.account)?.r ?? null;
    if (fallbackRole) {
      localStorage.setItem(LAST_ROLE_KEY, fallbackRole);
    } else {
      localStorage.removeItem(LAST_ROLE_KEY);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:session-updated'));
  }
};
