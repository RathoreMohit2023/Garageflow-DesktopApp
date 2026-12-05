import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { deleteApp, initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { auth, db, firebaseConfig } from './config';
import LocalStore from './localStore';
import {
  clearSessionKeys,
  getActiveTenantId,
  setActiveTenantId,
  setFirebaseUid,
} from './session';
import { kvGetItem, kvSetItem } from './tenantKv';
import { toKvDocId } from './keys';

const normalizeEmail = (value = '') => String(value).trim().toLowerCase();

export const mapAuthError = (error) => {
  const code = error?.code || '';
  if (
    code.includes('user-not-found') ||
    code.includes('wrong-password') ||
    code.includes('invalid-credential') ||
    code.includes('invalid-email')
  ) {
    return 'Invalid email or password.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (code.includes('weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many attempts. Try again later.';
  }
  if (code.includes('network')) {
    return 'Network error. Check your internet connection.';
  }
  if (code.includes('requires-recent-login')) {
    return 'Please sign in again before changing your password.';
  }
  return error?.message || 'Login failed. Please try again.';
};

async function seedTenantLocalCache(tenantId, tenantData, userProfile) {
  const adminEmail =
    normalizeEmail(tenantData?.adminEmail || tenantData?.admin?.email) ||
    normalizeEmail(userProfile?.email);

  const adminRecord = {
    name: tenantData?.admin?.name || userProfile?.name || '',
    email: adminEmail,
    phone: tenantData?.admin?.phone || userProfile?.phone || '',
    role: 'admin',
    uid: userProfile?.uid || tenantData?.adminUid || '',
    tenantId,
  };

  let garage = tenantData?.garage || {};
  try {
    const garageSnap = await getDoc(doc(db, 'tenants', tenantId, 'garage', 'profile'));
    if (garageSnap.exists()) garage = garageSnap.data() || garage;
  } catch (error) {
    console.log('Garage profile fetch failed:', error);
  }

  await LocalStore.setItem('activeRole', 'admin');
  await LocalStore.setItem('activeAdmin', adminEmail);
  await LocalStore.setItem('adminData', JSON.stringify(adminRecord));
  await setActiveTenantId(tenantId);
  await setFirebaseUid(userProfile?.uid || '');

  await kvSetItem(`admin_${adminEmail}`, JSON.stringify(adminRecord));
  await kvSetItem(`garage_${adminEmail}`, JSON.stringify(garage || {}));

  const employeesDoc = await getDoc(
    doc(db, 'tenants', tenantId, 'kv', toKvDocId(`employees_${adminEmail}`))
  );
  if (!employeesDoc.exists()) {
    await kvSetItem(`employees_${adminEmail}`, JSON.stringify([]));
  }
}

export async function upsertEmailIndex({
  email,
  tenantId,
  role = 'employee',
  adminEmail = '',
  name = '',
}) {
  const normalized = normalizeEmail(email);
  if (!normalized || !tenantId) return;

  await setDoc(
    doc(db, 'emailIndex', normalized),
    {
      email: normalized,
      tenantId,
      role,
      name,
      adminEmail: normalizeEmail(adminEmail),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Create Auth user without replacing the current admin session (secondary app).
 */
export async function createAuthUserSecondary(email, password, displayName = '') {
  const normalized = normalizeEmail(email);
  const secondaryName = `Secondary-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      normalized,
      password
    );
    if (displayName) await updateProfile(cred.user, { displayName });
    await signOut(secondaryAuth);
    return cred.user;
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
    getApps()
      .filter((a) => a.name.startsWith('Secondary-') && a.name !== secondaryName)
      .forEach((a) => deleteApp(a).catch(() => {}));
  }
}

const isSuspended = (tenantData) => {
  const status = tenantData?.subscription?.status || tenantData?.status;
  return status === 'suspended' || status === 'inactive';
};

/**
 * Tenant admin login via Firebase Auth (tenant created from the web admin panel).
 */
export async function loginTenantAdmin(email, password) {
  const normalized = normalizeEmail(email);
  if (!normalized || !password) {
    return { ok: false, message: 'Email and password are required.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, normalized, password);
    const uid = cred.user.uid;

    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      await signOut(auth);
      return { ok: false, message: 'No GarageFlow profile found for this account.' };
    }

    const userProfile = { uid, ...userSnap.data() };
    if (userProfile.role === 'super_admin') {
      await signOut(auth);
      return {
        ok: false,
        message: 'Super admin must use the web admin panel, not the GarageFlow app.',
      };
    }

    if (userProfile.role !== 'tenant_admin' && userProfile.role !== 'admin') {
      await signOut(auth);
      return {
        ok: false,
        message: 'This account is not a workshop admin. Use the Employee tab.',
      };
    }

    const tenantId = userProfile.tenantId;
    if (!tenantId) {
      await signOut(auth);
      return { ok: false, message: 'Tenant not linked to this account.' };
    }

    const tenantSnap = await getDoc(doc(db, 'tenants', tenantId));
    if (!tenantSnap.exists()) {
      await signOut(auth);
      return { ok: false, message: 'Tenant workspace was not found.' };
    }

    const tenantData = tenantSnap.data();
    if (isSuspended(tenantData)) {
      await signOut(auth);
      return {
        ok: false,
        message: 'This workshop account is suspended. Contact GarageFlow support.',
      };
    }

    await seedTenantLocalCache(tenantId, tenantData, {
      ...userProfile,
      email: normalized,
    });

    await upsertEmailIndex({
      email: normalized,
      tenantId,
      role: 'tenant_admin',
      adminEmail: normalized,
      name: tenantData?.admin?.name || userProfile.name || '',
    });

    return { ok: true, tenantId, adminEmail: normalized, tenant: tenantData };
  } catch (error) {
    console.log('loginTenantAdmin error:', error);
    return { ok: false, message: mapAuthError(error) };
  }
}

/**
 * Employee login via Firebase Auth (created when admin adds an employee).
 */
export async function loginTenantEmployee(email, password) {
  const normalized = normalizeEmail(email);
  if (!normalized || !password) {
    return { ok: false, message: 'Email and password are required.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, normalized, password);
    const uid = cred.user.uid;

    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      await signOut(auth);
      return {
        ok: false,
        message: 'Employee profile not found. Ask admin to recreate your account.',
      };
    }

    const userProfile = { uid, ...userSnap.data() };
    if (userProfile.role !== 'employee') {
      await signOut(auth);
      return { ok: false, message: 'This account is not an employee. Use the Admin tab.' };
    }

    const tenantId = userProfile.tenantId;
    if (!tenantId) {
      await signOut(auth);
      return { ok: false, message: 'Employee is not linked to a workshop.' };
    }

    const tenantSnap = await getDoc(doc(db, 'tenants', tenantId));
    const tenantData = tenantSnap.exists() ? tenantSnap.data() : {};
    if (isSuspended(tenantData)) {
      await signOut(auth);
      return { ok: false, message: 'This workshop account is suspended.' };
    }

    const ownerEmail = normalizeEmail(
      userProfile.adminEmail || tenantData?.adminEmail || tenantData?.admin?.email || ''
    );

    await setActiveTenantId(tenantId);
    await setFirebaseUid(uid);

    let employeeRecord = {
      fullname: userProfile.name || '',
      name: userProfile.name || '',
      username: userProfile.username || normalized,
      email: normalized,
      phone: userProfile.phone || '',
      contact: userProfile.phone || '',
      address: userProfile.address || '',
      role: userProfile.designation || userProfile.role || 'employee',
      designation: userProfile.designation || '',
      createdBy: ownerEmail,
      adminEmail: ownerEmail,
      allowedScreens: userProfile.allowedScreens || [],
      permissions: userProfile.permissions || null,
      uid,
    };

    if (ownerEmail) {
      const raw = await kvGetItem(`employees_${ownerEmail}`);
      const employees = raw ? JSON.parse(raw) : [];
      const found = (employees || []).find(
        (emp) => normalizeEmail(emp.email) === normalized
      );
      if (found) {
        const fullName = found.fullname || found.name || userProfile.name || '';
        const phone = found.phone || found.contact || userProfile.phone || '';
        employeeRecord = {
          ...found,
          uid,
          fullname: fullName,
          name: fullName,
          phone,
          contact: phone,
          address: found.address || userProfile.address || '',
          email: normalized,
          role: found.role || found.designation || employeeRecord.role,
        };
      }
    }

    await LocalStore.setItem('activeRole', 'employee');
    await LocalStore.setItem('employeeData', JSON.stringify(employeeRecord));
    if (ownerEmail) await LocalStore.setItem('activeAdmin', ownerEmail);

    return { ok: true, tenantId, employee: employeeRecord };
  } catch (error) {
    console.log('loginTenantEmployee error:', error);
    return { ok: false, message: mapAuthError(error) };
  }
}

export async function registerEmployeeAuthAndProfile({
  email,
  password,
  name,
  phone,
  address,
  username,
  designation,
  allowedScreens,
  permissions,
  adminEmail,
}) {
  const tenantId = await getActiveTenantId();
  if (!tenantId) throw new Error('No active tenant. Please sign in again.');

  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error('Employee email is required for cloud login.');

  const authUser = await createAuthUserSecondary(normalized, password, name);

  await setDoc(doc(db, 'users', authUser.uid), {
    uid: authUser.uid,
    email: normalized,
    name,
    phone: phone || '',
    address: address || '',
    username: username || '',
    designation: designation || 'employee',
    role: 'employee',
    tenantId,
    adminEmail: normalizeEmail(adminEmail),
    allowedScreens: allowedScreens || [],
    permissions: permissions || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, 'tenants', tenantId, 'users', authUser.uid), {
    uid: authUser.uid,
    email: normalized,
    name,
    phone: phone || '',
    address: address || '',
    role: 'employee',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await upsertEmailIndex({
    email: normalized,
    tenantId,
    role: 'employee',
    adminEmail,
    name,
  });

  return authUser;
}

/** Password reset by email link (replaces the local-only reset in the mobile app). */
export async function sendResetEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { ok: false, message: 'Please enter your email.' };
  try {
    await sendPasswordResetEmail(auth, normalized);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: mapAuthError(error) };
  }
}

export async function changeOwnPassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user?.email) return { ok: false, message: 'Not signed in.' };
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: mapAuthError(error) };
  }
}

export async function logoutFirebaseSession() {
  try {
    if (auth?.currentUser) await signOut(auth);
  } catch (error) {
    console.log('Firebase signOut error:', error);
  }
  await clearSessionKeys();
}
