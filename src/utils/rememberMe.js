/**
 * "Remember me" credentials, stored per role.
 * On desktop the password is encrypted with the OS keychain (Electron
 * safeStorage). If encryption is unavailable we only remember the email.
 */
import LocalStore from '../firebase/localStore';

const REMEMBER_KEY = 'rememberMeCredentials';
const bridge = () => (typeof window !== 'undefined' ? window.garageflow?.secure : null);

const normalizeRole = (role) => (role === 'admin' ? 'admin' : 'employee');
const emptyStore = () => ({ admin: null, employee: null });

const toEntry = (data) => {
  if (!data?.enabled || !data?.email) return null;
  return {
    enabled: true,
    email: data.email || '',
    password: data.password || '',
    savedAt: data.savedAt || Date.now(),
  };
};

const readStore = async () => {
  try {
    const secure = bridge();
    let raw = null;
    if (secure && (await secure.isAvailable())) {
      raw = await secure.get(REMEMBER_KEY);
    } else {
      // Fallback keeps the email only (no password at rest).
      raw = await LocalStore.getItem(REMEMBER_KEY);
    }
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    return { admin: toEntry(parsed?.admin), employee: toEntry(parsed?.employee) };
  } catch (error) {
    console.log('Failed to load Remember Me data:', error);
    return emptyStore();
  }
};

const writeStore = async (store) => {
  const next = { admin: toEntry(store?.admin), employee: toEntry(store?.employee) };
  const secure = bridge();
  const canEncrypt = secure && (await secure.isAvailable());

  if (!next.admin && !next.employee) {
    if (secure) await secure.remove(REMEMBER_KEY);
    await LocalStore.removeItem(REMEMBER_KEY);
    return;
  }

  if (canEncrypt) {
    await secure.set(REMEMBER_KEY, JSON.stringify(next));
    await LocalStore.removeItem(REMEMBER_KEY);
    return;
  }

  const stripped = {};
  ['admin', 'employee'].forEach((r) => {
    stripped[r] = next[r] ? { ...next[r], password: '' } : null;
  });
  await LocalStore.setItem(REMEMBER_KEY, JSON.stringify(stripped));
};

export const getRememberMeStore = async () => readStore();

export const getRememberedCredentials = async (role) => {
  const store = await readStore();
  if (role) {
    const entry = store[normalizeRole(role)];
    return entry ? { ...entry, role: normalizeRole(role) } : null;
  }
  const candidates = ['admin', 'employee']
    .map((r) => (store[r] ? { ...store[r], role: r } : null))
    .filter(Boolean);
  if (!candidates.length) return null;
  candidates.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  return candidates[0];
};

export const saveRememberedCredentials = async ({ role, email, password }) => {
  const store = await readStore();
  store[normalizeRole(role)] = {
    enabled: true,
    email: email?.trim() || '',
    password: password || '',
    savedAt: Date.now(),
  };
  await writeStore(store);
};

export const clearRememberedCredentials = async (role) => {
  if (!role) return writeStore(emptyStore());
  const store = await readStore();
  store[normalizeRole(role)] = null;
  await writeStore(store);
};
