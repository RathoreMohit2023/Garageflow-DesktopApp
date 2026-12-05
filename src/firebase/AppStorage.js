/**
 * Drop-in AsyncStorage replacement (same contract as the mobile app).
 * - Session / device keys -> local storage
 * - All workshop data keys -> Firestore tenants/{tenantId}/kv
 */
import LocalStore from './localStore';
import { isLocalOnlyKey } from './keys';
import {
  kvGetAllKeys,
  kvGetItem,
  kvMultiRemove,
  kvMultiSet,
  kvRemoveItem,
  kvSetItem,
  kvSubscribe,
  kvUpdateJson,
} from './tenantKv';

const AppStorage = {
  async getItem(key) {
    if (isLocalOnlyKey(key)) return LocalStore.getItem(key);
    try {
      return await kvGetItem(key);
    } catch (error) {
      console.log('AppStorage.getItem failed:', key, error);
      return null;
    }
  },

  async setItem(key, value) {
    if (isLocalOnlyKey(key)) return LocalStore.setItem(key, value);
    return kvSetItem(key, value);
  },

  async removeItem(key) {
    if (isLocalOnlyKey(key)) return LocalStore.removeItem(key);
    return kvRemoveItem(key);
  },

  async getAllKeys() {
    const localKeys = await LocalStore.getAllKeys();
    let remoteKeys = [];
    try {
      remoteKeys = await kvGetAllKeys();
    } catch (error) {
      console.log('AppStorage.getAllKeys remote failed:', error);
    }
    return Array.from(new Set([...(localKeys || []), ...(remoteKeys || [])]));
  },

  async multiRemove(keys = []) {
    const local = [];
    const remote = [];
    keys.forEach((key) => (isLocalOnlyKey(key) ? local : remote).push(key));
    if (local.length) await LocalStore.multiRemove(local);
    if (remote.length) await kvMultiRemove(remote);
  },

  async multiSet(pairs = []) {
    const local = [];
    const remote = [];
    pairs.forEach((pair) => (isLocalOnlyKey(pair[0]) ? local : remote).push(pair));
    if (local.length) await LocalStore.multiSet(local);
    if (remote.length) await kvMultiSet(remote);
  },

  /** Live updates for a workshop-data key (desktop only addition). */
  subscribe(key, onValue, onError) {
    if (isLocalOnlyKey(key)) return () => {};
    return kvSubscribe(key, onValue, onError);
  },

  /** Atomic JSON read-modify-write (safe when mobile + desktop edit together). */
  async updateJson(key, updater, fallback = []) {
    if (isLocalOnlyKey(key)) {
      const raw = await LocalStore.getItem(key);
      const next = await updater(raw ? JSON.parse(raw) : fallback);
      await LocalStore.setItem(key, JSON.stringify(next));
      return next;
    }
    return kvUpdateJson(key, updater, fallback);
  },

  async clear() {
    // Never wipe remote tenant data from a device clear - only local session.
    const keys = await LocalStore.getAllKeys();
    if (keys?.length) await LocalStore.multiRemove(keys);
  },
};

export default AppStorage;
