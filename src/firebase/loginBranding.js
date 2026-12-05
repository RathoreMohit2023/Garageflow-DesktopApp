import { doc, getDoc } from 'firebase/firestore';
import { db } from './config';
import AppStorage from './AppStorage';
import { getActiveTenantId } from './session';
import defaultLogo from '../assets/Garage-logo.png';

// Everything the user sees is just "GarageFlow".
export const DEFAULT_APP_NAME = 'GarageFlow';
export const DEFAULT_APP_LOGO = defaultLogo;
export const DEFAULT_APP_TAGLINE = 'Workshop management made simple';

const normalizeEmail = (value = '') => value.trim().toLowerCase();

const parseJson = (raw) => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const buildBranding = (garage) => {
  const companyName = garage?.name?.trim();
  if (!companyName) {
    return {
      name: DEFAULT_APP_NAME,
      tagline: DEFAULT_APP_TAGLINE,
      logoUri: null,
      isCompany: false,
    };
  }
  return {
    name: companyName,
    tagline: garage?.email?.trim() || 'Welcome back to your workspace',
    logoUri: garage?.logo || null,
    isCompany: true,
  };
};

const getGarageForAdminEmail = async (adminEmail) => {
  if (!adminEmail) return null;

  const tenantId = await getActiveTenantId();
  if (tenantId) {
    const cached = parseJson(await AppStorage.getItem(`garage_${adminEmail}`));
    if (cached) return cached;
  }

  try {
    const indexSnap = await getDoc(doc(db, 'emailIndex', normalizeEmail(adminEmail)));
    if (indexSnap.exists()) {
      const { tenantId: tid } = indexSnap.data() || {};
      if (tid) {
        const garageSnap = await getDoc(doc(db, 'tenants', tid, 'garage', 'profile'));
        if (garageSnap.exists()) return garageSnap.data();
        const tenantSnap = await getDoc(doc(db, 'tenants', tid));
        if (tenantSnap.exists()) return tenantSnap.data()?.garage || null;
      }
    }
  } catch (error) {
    console.log('Garage lookup via Firestore failed:', error);
  }

  return null;
};

const readIndex = async (email) => {
  const target = normalizeEmail(email);
  if (!target) return null;
  try {
    const snap = await getDoc(doc(db, 'emailIndex', target));
    return snap.exists() ? { target, ...snap.data() } : null;
  } catch (error) {
    console.log('emailIndex lookup failed:', error);
    return null;
  }
};

/**
 * Resolve login-screen branding from typed email + selected role.
 * Defaults to the GarageFlow logo/name until a company is found.
 */
export const resolveLoginBranding = async (email, role = 'employee') => {
  const fallback = buildBranding(null);
  const cleaned = email?.trim();
  if (!cleaned || !cleaned.includes('@')) return fallback;

  try {
    const index = await readIndex(cleaned);
    if (!index) return fallback;

    if (role === 'admin') {
      if (index.role !== 'tenant_admin' && index.role !== 'admin') return fallback;
      return buildBranding(await getGarageForAdminEmail(index.target));
    }

    if (index.role !== 'employee') return fallback;
    const adminEmail = normalizeEmail(index.adminEmail || '');
    if (!adminEmail) return fallback;
    return buildBranding(await getGarageForAdminEmail(adminEmail));
  } catch (error) {
    console.log('Login branding lookup failed:', error);
    return fallback;
  }
};

export default resolveLoginBranding;
