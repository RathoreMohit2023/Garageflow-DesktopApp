/** Keys that stay on the device (not synced to Firestore). */
export const LOCAL_ONLY_KEYS = new Set([
  "activeRole",
  "activeAdmin",
  "adminData",
  "employeeData",
  "activeTenantId",
  "firebaseUid",
  "rememberMeCredentials",
  "permissionsOnboardingCompleted",
]);

export const isLocalOnlyKey = (key = "") => {
  if (!key) return true;
  if (LOCAL_ONLY_KEYS.has(key)) return true;
  // Never put raw passwords / session tokens in ambiguous keys
  return false;
};

export const toKvDocId = (key = "") =>
  encodeURIComponent(String(key)).replace(/%/g, "_");

export const fromKvDocId = (docId = "") => {
  try {
    return decodeURIComponent(String(docId).replace(/_/g, "%"));
  } catch {
    return docId;
  }
};
