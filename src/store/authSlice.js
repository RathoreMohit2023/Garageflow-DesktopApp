import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import LocalStore from '../firebase/localStore';
import AppStorage from '../firebase/AppStorage';
import { getActiveTenantId } from '../firebase/session';
import {
  loginTenantAdmin,
  loginTenantEmployee,
  logoutFirebaseSession,
} from '../firebase/authService';
import {
  ALL_SIDEBAR_SCREEN_KEYS,
  DEFAULT_EMPLOYEE_ALLOWED_SCREENS,
  normalizePermissions,
  resolveEmployeePermissions,
  permissionsToAllowedScreens,
  createEmptyPermissionsMap,
} from '../utils/rolePermissions';

const parseJson = (raw, fallback = null) => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const fullAccessMap = () => {
  const map = createEmptyPermissionsMap();
  ALL_SIDEBAR_SCREEN_KEYS.forEach((k) => {
    map[k] = { create: true, read: true, update: true, delete: true };
  });
  return map;
};

/** Build the session object (role, user, garage, permissions) from stored data. */
async function buildSession() {
  const role = await LocalStore.getItem('activeRole');
  const tenantId = await getActiveTenantId();
  if (!role || !tenantId) return null;

  let user = null;
  if (role === 'admin') {
    user = parseJson(await LocalStore.getItem('adminData'));
  } else if (role === 'employee') {
    user = parseJson(await LocalStore.getItem('employeeData'));
  }
  if (!user) return null;

  const adminEmail = String(
    (await LocalStore.getItem('activeAdmin')) ||
      user.adminEmail ||
      user.createdBy ||
      user.email ||
      ''
  ).toLowerCase();

  // Garage profile (shared with mobile app through Firestore kv)
  let garage = parseJson(await AppStorage.getItem(`garage_${adminEmail}`), null);
  if (!garage?.name) {
    try {
      const snap = await getDoc(doc(db, 'tenants', tenantId, 'garage', 'profile'));
      if (snap.exists()) garage = snap.data();
    } catch {}
  }

  let permissions;
  if (role === 'admin') {
    permissions = fullAccessMap();
  } else {
    // Prefer freshest permissions from the employees list
    let fresh = user;
    try {
      const list = parseJson(await AppStorage.getItem(`employees_${adminEmail}`), []);
      const found = (Array.isArray(list) ? list : []).find(
        (e) =>
          (e.uid && user.uid && e.uid === user.uid) ||
          (e.email && user.email && e.email.toLowerCase() === user.email.toLowerCase())
      );
      if (found) fresh = { ...user, ...found, uid: user.uid };
    } catch {}
    permissions = resolveEmployeePermissions(fresh);
  }

  return {
    role,
    tenantId,
    adminEmail,
    user: { ...user, role: role === 'admin' ? 'admin' : user.role || 'employee' },
    garage: garage || null,
    permissions,
    allowedScreens:
      role === 'admin'
        ? [...ALL_SIDEBAR_SCREEN_KEYS]
        : permissionsToAllowedScreens(permissions) || [...DEFAULT_EMPLOYEE_ALLOWED_SCREENS],
  };
}

/** Called once on startup: restore the Firebase session if there is one. */
export const bootstrapSession = createAsyncThunk('auth/bootstrap', async () => {
  if (!isFirebaseConfigured()) {
    return { configured: false, session: null };
  }
  // Wait for Firebase Auth to restore the persisted user.
  const firebaseUser = await new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });
  if (!firebaseUser) {
    await LocalStore.multiRemove(['activeRole', 'adminData', 'employeeData']);
    return { configured: true, session: null };
  }
  return { configured: true, session: await buildSession() };
});

export const login = createAsyncThunk(
  'auth/login',
  async ({ role, email, password }, { rejectWithValue }) => {
    const result =
      role === 'admin'
        ? await loginTenantAdmin(email, password)
        : await loginTenantEmployee(email, password);
    if (!result.ok) return rejectWithValue(result.message);
    const session = await buildSession();
    if (!session) return rejectWithValue('Unable to start your session.');
    return session;
  }
);

export const refreshSession = createAsyncThunk('auth/refresh', async () => buildSession());

export const logout = createAsyncThunk('auth/logout', async () => {
  await logoutFirebaseSession();
});

const initialState = {
  status: 'loading', // loading | anon | authed
  configured: true,
  session: null,
  loginError: '',
  loggingIn: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearLoginError(state) {
      state.loginError = '';
    },
    setGarage(state, action) {
      if (state.session) state.session.garage = action.payload;
    },
    setUser(state, action) {
      if (state.session) state.session.user = { ...state.session.user, ...action.payload };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state, { payload }) => {
        state.configured = payload.configured;
        state.session = payload.session;
        state.status = payload.session ? 'authed' : 'anon';
      })
      .addCase(bootstrapSession.rejected, (state) => {
        state.status = 'anon';
      })
      .addCase(login.pending, (state) => {
        state.loggingIn = true;
        state.loginError = '';
      })
      .addCase(login.fulfilled, (state, { payload }) => {
        state.loggingIn = false;
        state.session = payload;
        state.status = 'authed';
      })
      .addCase(login.rejected, (state, { payload }) => {
        state.loggingIn = false;
        state.loginError = payload || 'Login failed. Please try again.';
      })
      .addCase(refreshSession.fulfilled, (state, { payload }) => {
        if (payload) state.session = payload;
      })
      .addCase(logout.fulfilled, (state) => {
        state.session = null;
        state.status = 'anon';
      });
  },
});

export const { clearLoginError, setGarage, setUser } = authSlice.actions;
export { normalizePermissions };
export default authSlice.reducer;
