/**
 * AsyncStorage-compatible wrapper over localStorage (device-only session keys).
 */
const safe = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  remove: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

const PREFIX = 'gf:';

const LocalStore = {
  async getItem(key) {
    return safe.get(PREFIX + key);
  },
  async setItem(key, value) {
    safe.set(PREFIX + key, String(value));
  },
  async removeItem(key) {
    safe.remove(PREFIX + key);
  },
  async multiRemove(keys = []) {
    keys.forEach((k) => safe.remove(PREFIX + k));
  },
  async multiSet(pairs = []) {
    pairs.forEach(([k, v]) => safe.set(PREFIX + k, String(v)));
  },
  async getAllKeys() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length));
      }
    } catch {}
    return out;
  },
};

export default LocalStore;
