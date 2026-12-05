import LocalStore from './localStore';

const TENANT_ID_KEY = 'activeTenantId';
const FIREBASE_UID_KEY = 'firebaseUid';

export async function getActiveTenantId() {
  return LocalStore.getItem(TENANT_ID_KEY);
}

export async function setActiveTenantId(tenantId) {
  if (!tenantId) return LocalStore.removeItem(TENANT_ID_KEY);
  return LocalStore.setItem(TENANT_ID_KEY, tenantId);
}

export async function getFirebaseUid() {
  return LocalStore.getItem(FIREBASE_UID_KEY);
}

export async function setFirebaseUid(uid) {
  if (!uid) return LocalStore.removeItem(FIREBASE_UID_KEY);
  return LocalStore.setItem(FIREBASE_UID_KEY, uid);
}

export async function clearSessionKeys() {
  await LocalStore.multiRemove([
    'activeRole',
    'activeAdmin',
    'adminData',
    'employeeData',
    TENANT_ID_KEY,
    FIREBASE_UID_KEY,
  ]);
}
