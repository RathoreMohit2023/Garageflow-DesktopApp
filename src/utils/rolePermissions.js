import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/config";
import AsyncStorage from "../firebase/AppStorage";

export const CRUD_ACTIONS = ["create", "read", "update", "delete"];

export const SIDEBAR_PERMISSION_SCREENS = [
  {
    label: "Dashboard",
    icon: "view-dashboard-outline",
    screen: "Dashboard",
  },
  {
    label: "Parts Approval",
    icon: "clipboard-text-outline",
    screen: "partsApproval",
  },
  {
    label: "Parts Inventory",
    icon: "warehouse",
    screen: "partsInventary",
  },
  {
    label: "Accounts",
    icon: "account-cash-outline",
    screen: "Accounts",
  },
  {
    label: "Report Generation",
    icon: "file-chart-outline",
    screen: "Report_Genration",
  },
  {
    label: "Create Employee",
    icon: "card-account-details-outline",
    screen: "createEmployeeID",
  },
  {
    label: "User and Permission",
    icon: "shield-account-outline",
    screen: "employeeDetails",
  },
  {
    label: "Notification",
    icon: "bell-outline",
    screen: "notification",
  },
  {
    label: "Settings",
    icon: "cog-outline",
    screen: "settings",
  },
];

export const ALL_SIDEBAR_SCREEN_KEYS = SIDEBAR_PERMISSION_SCREENS.map(
  (item) => item.screen
);

const emptyCrud = () => ({
  create: false,
  read: false,
  update: false,
  delete: false,
});

const crud = ({ create = false, read = false, update = false, delete: del = false } = {}) => ({
  create: !!create,
  read: !!read,
  update: !!update,
  delete: !!del,
});

const readOnly = () => crud({ read: true });
const fullAccess = () => crud({ create: true, read: true, update: true, delete: true });

/**
 * Role-based default CRUD matrix.
 * Sidebar shows a screen only when `read` is true.
 */
export const ROLE_PERMISSION_DEFAULTS = {
  advisor: {
    Dashboard: readOnly(),
    partsApproval: readOnly(),
    partsInventary: readOnly(),
    Accounts: emptyCrud(),
    Report_Genration: readOnly(),
    createEmployeeID: emptyCrud(),
    employeeDetails: emptyCrud(),
    notification: readOnly(),
    settings: readOnly(),
  },
  accountant: {
    Dashboard: readOnly(),
    partsApproval: emptyCrud(),
    partsInventary: readOnly(),
    Accounts: fullAccess(),
    Report_Genration: readOnly(),
    createEmployeeID: emptyCrud(),
    employeeDetails: emptyCrud(),
    notification: readOnly(),
    settings: readOnly(),
  },
  partsincharge: {
    Dashboard: readOnly(),
    partsApproval: fullAccess(),
    partsInventary: fullAccess(),
    Accounts: emptyCrud(),
    Report_Genration: readOnly(),
    createEmployeeID: emptyCrud(),
    employeeDetails: emptyCrud(),
    notification: readOnly(),
    settings: readOnly(),
  },
  workshopmanager: {
    Dashboard: fullAccess(),
    partsApproval: fullAccess(),
    partsInventary: fullAccess(),
    Accounts: readOnly(),
    Report_Genration: fullAccess(),
    createEmployeeID: emptyCrud(),
    employeeDetails: emptyCrud(),
    notification: readOnly(),
    settings: readOnly(),
  },
};

/** Safe defaults until admin customizes permissions for a sub-user */
export const DEFAULT_EMPLOYEE_ALLOWED_SCREENS = [
  "Dashboard",
  "notification",
  "settings",
];

const parseJson = (raw, fallback = null) => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
};

export const createEmptyPermissionsMap = () => {
  const map = {};
  ALL_SIDEBAR_SCREEN_KEYS.forEach((screen) => {
    map[screen] = emptyCrud();
  });
  return map;
};

export const getRoleDefaultPermissions = (role = "") => {
  const base = createEmptyPermissionsMap();
  const roleKey = String(role || "").toLowerCase();
  const defaults = ROLE_PERMISSION_DEFAULTS[roleKey];

  if (!defaults) {
    DEFAULT_EMPLOYEE_ALLOWED_SCREENS.forEach((screen) => {
      base[screen] = readOnly();
    });
    return base;
  }

  ALL_SIDEBAR_SCREEN_KEYS.forEach((screen) => {
    base[screen] = crud(defaults[screen] || emptyCrud());
  });
  return base;
};

export const permissionsToAllowedScreens = (permissions = {}) =>
  ALL_SIDEBAR_SCREEN_KEYS.filter((screen) => permissions?.[screen]?.read);

export const allowedScreensToPermissions = (screens = [], role = "") => {
  const base = getRoleDefaultPermissions(role);
  const allowed = Array.isArray(screens) ? screens : [];

  ALL_SIDEBAR_SCREEN_KEYS.forEach((screen) => {
    if (allowed.includes(screen)) {
      base[screen] = {
        ...base[screen],
        read: true,
      };
    } else {
      base[screen] = emptyCrud();
    }
  });

  return base;
};

export const normalizePermissions = (permissions, role = "") => {
  if (permissions && typeof permissions === "object" && !Array.isArray(permissions)) {
    const base = createEmptyPermissionsMap();
    ALL_SIDEBAR_SCREEN_KEYS.forEach((screen) => {
      base[screen] = crud(permissions[screen] || emptyCrud());
    });
    return base;
  }

  return getRoleDefaultPermissions(role);
};

/** Resolve permissions object from employee record (supports legacy allowedScreens). */
export const resolveEmployeePermissions = (employee = {}) => {
  if (employee?.permissions && typeof employee.permissions === "object") {
    return normalizePermissions(employee.permissions, employee.role);
  }

  if (Array.isArray(employee?.allowedScreens) && employee.allowedScreens.length) {
    return allowedScreensToPermissions(employee.allowedScreens, employee.role);
  }

  return getRoleDefaultPermissions(employee?.role);
};

export const normalizeAllowedScreens = (screens) => {
  if (!Array.isArray(screens)) {
    return [...DEFAULT_EMPLOYEE_ALLOWED_SCREENS];
  }

  const unique = [
    ...new Set(
      screens.filter((screen) => ALL_SIDEBAR_SCREEN_KEYS.includes(screen))
    ),
  ];

  return unique.length ? unique : ["Dashboard"];
};

export const sameEmployee = (a = {}, b = {}) => {
  if (!a || !b) return false;
  if (a.uid && b.uid && a.uid === b.uid) return true;
  if (a.email && b.email && a.email.toLowerCase() === b.email.toLowerCase()) {
    return true;
  }
  if (a.username && b.username && a.username === b.username) return true;
  return false;
};

export const getEmployeeMatchKey = (employee = {}) =>
  employee.uid ||
  employee.email ||
  employee.username ||
  employee.id ||
  "";

export const getAdminStorageKey = async () => {
  const adminData = parseJson(await AsyncStorage.getItem("adminData"), null);
  if (adminData?.email || adminData?.username) {
    return `employees_${adminData.email || adminData.username}`;
  }

  const activeAdmin = await AsyncStorage.getItem("activeAdmin");
  if (activeAdmin) {
    return `employees_${activeAdmin}`;
  }

  return "";
};

export const loadAdminEmployees = async () => {
  const storageKey = await getAdminStorageKey();
  if (!storageKey) return [];

  const employees = parseJson(await AsyncStorage.getItem(storageKey), []);
  return Array.isArray(employees) ? employees : [];
};

export const saveEmployeePermissions = async (employeeKey, permissions) => {
  const storageKey = await getAdminStorageKey();
  if (!storageKey) {
    throw new Error("Admin account not found");
  }

  const employees = parseJson(await AsyncStorage.getItem(storageKey), []);
  if (!Array.isArray(employees) || !employees.length) {
    throw new Error("No employees found");
  }

  const normalized = normalizePermissions(permissions);
  const allowedScreens = permissionsToAllowedScreens(normalized);
  let updatedEmployee = null;

  const updatedEmployees = employees.map((employee) => {
    const matches =
      getEmployeeMatchKey(employee) === employeeKey ||
      employee.username === employeeKey ||
      employee.email === employeeKey ||
      employee.uid === employeeKey;

    if (!matches) return employee;

    updatedEmployee = {
      ...employee,
      permissions: normalized,
      allowedScreens,
    };
    return updatedEmployee;
  });

  if (!updatedEmployee) {
    throw new Error("Selected employee not found");
  }

  await AsyncStorage.setItem(storageKey, JSON.stringify(updatedEmployees));

  // Keep active employee session in sync when editing the same user
  const activeRole = await AsyncStorage.getItem("activeRole");
  if (activeRole === "employee") {
    const employeeData = parseJson(
      await AsyncStorage.getItem("employeeData"),
      null
    );
    if (
      employeeData &&
      (sameEmployee(employeeData, updatedEmployee) ||
        getEmployeeMatchKey(employeeData) === employeeKey)
    ) {
      await AsyncStorage.setItem(
        "employeeData",
        JSON.stringify({
          ...employeeData,
          permissions: normalized,
          allowedScreens,
        })
      );
    }
  }

  // Sync cloud user profile when uid is available
  if (updatedEmployee?.uid) {
    try {
      await setDoc(
        doc(db, "users", updatedEmployee.uid),
        {
          permissions: normalized,
          allowedScreens,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      console.log("Failed to sync permissions to Firestore user:", error);
    }
  }

  return updatedEmployee;
};

/** @deprecated Use saveEmployeePermissions — kept for Settings modal compatibility */
export const saveEmployeeAllowedScreens = async (username, allowedScreens) => {
  const employees = await loadAdminEmployees();
  const employee =
    employees.find(
      (emp) =>
        emp.username === username ||
        emp.email === username ||
        getEmployeeMatchKey(emp) === username
    ) || {};

  const permissions = allowedScreensToPermissions(
    allowedScreens,
    employee.role
  );
  return saveEmployeePermissions(username, permissions);
};

/**
 * Resolve which sidebar screens the current session can see.
 * Admin always sees all screens. Employees need `read: true`.
 */
export const resolveVisibleSidebarScreens = async () => {
  const activeRole = await AsyncStorage.getItem("activeRole");

  if (activeRole === "admin") {
    return [...ALL_SIDEBAR_SCREEN_KEYS];
  }

  if (activeRole !== "employee") {
    return [...DEFAULT_EMPLOYEE_ALLOWED_SCREENS];
  }

  const employeeData = parseJson(
    await AsyncStorage.getItem("employeeData"),
    null
  );

  if (!employeeData) {
    return [...DEFAULT_EMPLOYEE_ALLOWED_SCREENS];
  }

  // Prefer freshest permissions from employees list
  try {
    const createdBy = employeeData.createdBy || employeeData.adminEmail || "";
    const candidateKeys = [];

    if (createdBy) candidateKeys.push(`employees_${createdBy}`);

    const activeAdmin = await AsyncStorage.getItem("activeAdmin");
    if (activeAdmin) candidateKeys.push(`employees_${activeAdmin}`);

    for (const key of candidateKeys) {
      const employees = parseJson(await AsyncStorage.getItem(key), []);
      if (!Array.isArray(employees)) continue;

      const fresh = employees.find((emp) => sameEmployee(emp, employeeData));
      if (fresh) {
        return permissionsToAllowedScreens(resolveEmployeePermissions(fresh));
      }
    }
  } catch (error) {
    console.log("Failed to refresh employee permissions:", error);
  }

  return permissionsToAllowedScreens(resolveEmployeePermissions(employeeData));
};

export default {
  CRUD_ACTIONS,
  SIDEBAR_PERMISSION_SCREENS,
  ALL_SIDEBAR_SCREEN_KEYS,
  DEFAULT_EMPLOYEE_ALLOWED_SCREENS,
  ROLE_PERMISSION_DEFAULTS,
  normalizeAllowedScreens,
  normalizePermissions,
  resolveEmployeePermissions,
  getRoleDefaultPermissions,
  permissionsToAllowedScreens,
  allowedScreensToPermissions,
  loadAdminEmployees,
  saveEmployeeAllowedScreens,
  saveEmployeePermissions,
  resolveVisibleSidebarScreens,
  getEmployeeMatchKey,
  sameEmployee,
};
