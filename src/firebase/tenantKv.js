import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from './config';
import { getActiveTenantId } from './session';
import { fromKvDocId, toKvDocId } from './keys';

// Same layout as the mobile app: tenants/{tenantId}/kv/{encodedKey}
const kvCollection = (tenantId) => collection(db, 'tenants', tenantId, 'kv');
const kvDoc = (tenantId, key) => doc(db, 'tenants', tenantId, 'kv', toKvDocId(key));

const readValue = (snap) => {
  if (!snap.exists()) return null;
  const data = snap.data();
  if (data == null) return null;
  if (typeof data.value === 'string') return data.value;
  if (data.value !== undefined) return JSON.stringify(data.value);
  return null;
};

export async function requireTenantId() {
  const tenantId = await getActiveTenantId();
  if (!tenantId) throw new Error('No active tenant. Please sign in again.');
  return tenantId;
}

export async function kvGetItem(key) {
  const tenantId = await getActiveTenantId();
  if (!tenantId) return null;
  return readValue(await getDoc(kvDoc(tenantId, key)));
}

export async function kvSetItem(key, value) {
  const tenantId = await requireTenantId();
  await setDoc(
    kvDoc(tenantId, key),
    {
      key,
      value: typeof value === 'string' ? value : JSON.stringify(value),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function kvRemoveItem(key) {
  const tenantId = await getActiveTenantId();
  if (!tenantId) return;
  await deleteDoc(kvDoc(tenantId, key));
}

export async function kvGetAllKeys() {
  const tenantId = await getActiveTenantId();
  if (!tenantId) return [];
  const snap = await getDocs(kvCollection(tenantId));
  return snap.docs.map((d) => d.data()?.key || fromKvDocId(d.id));
}

export async function kvMultiRemove(keys = []) {
  const tenantId = await getActiveTenantId();
  if (!tenantId || !keys.length) return;
  const batch = writeBatch(db);
  keys.forEach((key) => batch.delete(kvDoc(tenantId, key)));
  await batch.commit();
}

export async function kvMultiSet(pairs = []) {
  const tenantId = await requireTenantId();
  if (!pairs.length) return;
  const batch = writeBatch(db);
  pairs.forEach(([key, value]) => {
    batch.set(
      kvDoc(tenantId, key),
      {
        key,
        value: typeof value === 'string' ? value : JSON.stringify(value),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });
  await batch.commit();
}

/**
 * Live listener for one KV key so the desktop reflects changes made on the
 * mobile app (or another desktop) in real time. Returns an unsubscribe fn.
 */
export function kvSubscribe(key, onValue, onError) {
  let unsub = () => {};
  let cancelled = false;

  getActiveTenantId().then((tenantId) => {
    if (cancelled || !tenantId || !db) return;
    unsub = onSnapshot(
      kvDoc(tenantId, key),
      (snap) => onValue(readValue(snap)),
      (error) => onError?.(error)
    );
  });

  return () => {
    cancelled = true;
    unsub();
  };
}

/**
 * Atomic read-modify-write for a JSON value (lists such as repairOrders).
 * Mobile and desktop share the same document, so using a transaction avoids
 * one device overwriting the other's changes.
 *   updater(current) -> next   (current is parsed JSON or `fallback`)
 */
export async function kvUpdateJson(key, updater, fallback = []) {
  const tenantId = await requireTenantId();
  const ref = kvDoc(tenantId, key);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    let current = fallback;
    const raw = readValue(snap);
    if (raw) {
      try {
        current = JSON.parse(raw);
      } catch {
        current = fallback;
      }
    }
    const next = await updater(current);
    tx.set(
      ref,
      { key, value: JSON.stringify(next), updatedAt: serverTimestamp() },
      { merge: true }
    );
    return next;
  });
}
