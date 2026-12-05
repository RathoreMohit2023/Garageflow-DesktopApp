// Shared order helpers (same data model as the mobile app).
export const REPAIR_ORDERS_KEY = 'repairOrders';
export const VENDOR_ORDERS_KEY = 'vendorPartOrders';

export const ORDER_TABS = [
  { id: 'openOrders', label: 'Open Orders', title: 'Open Orders', status: 'openOrders', icon: 'ClipboardList' },
  { id: 'WIP', label: 'WIP', title: 'Work In Progress', status: 'WIP', icon: 'Timer' },
  { id: 'Pending', label: 'Pending', title: 'Pending', status: 'pending', icon: 'Clock' },
  { id: 'PaymentDue', label: 'Payment Due', title: 'Payment Due', status: 'paymentDue', icon: 'IndianRupee' },
  { id: 'CompleteOrders', label: 'Complete', title: 'Complete Orders', status: 'completeOrders', icon: 'BadgeCheck' },
];

export const orderStatus = (order) => order?.status || 'openOrders';

export const matchesTab = (order, tab) => {
  const status = orderStatus(order);
  if (tab.id === 'openOrders') return !order?.status || status === 'openOrders';
  if (tab.id === 'Pending') return status === 'pending' || status === 'Pending';
  if (tab.id === 'PaymentDue') return status === 'paymentDue' || status === 'PaymentDue';
  if (tab.id === 'CompleteOrders') return status === 'completeOrders' || status === 'CompleteOrders';
  return status === tab.status;
};

export const countByTab = (orders = []) => {
  const counts = {};
  ORDER_TABS.forEach((tab) => {
    counts[tab.id] = orders.filter((o) => matchesTab(o, tab)).length;
  });
  return counts;
};

export const getTabById = (id) => ORDER_TABS.find((t) => t.id === id) || ORDER_TABS[0];

export const getPartApprovalStatus = (part) => part?.approvalStatus || 'Reserved';

export const canCreateInvoiceFromPending = (parts = []) => {
  if (!Array.isArray(parts) || parts.length === 0) return true;
  return parts.every((p) => getPartApprovalStatus(p) === 'Issued');
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const getInventoryAvailableQty = (part) =>
  Number(part?.availableQuantity ?? part?.quantity ?? 0);

export const labourTotalOf = (labours = []) =>
  labours.reduce(
    (sum, l) => sum + Number(l.price) + (Number(l.price) * (l.gst || 0)) / 100,
    0
  );

export const orderTotalOf = (labours = [], parts = []) =>
  labourTotalOf(labours) + parts.reduce((s, p) => s + Number(p.price || 0), 0);

export const advanceKey = (jobCardNo) => `advancePayments_${jobCardNo}`;

export const parseJson = (raw, fallback = null) => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

/** Name saved as "Created by" on a job card. */
export const creatorNameOf = (session) => {
  const u = session?.user || {};
  if (session?.role === 'admin') return u.name || u.username || u.email || 'Admin';
  return u.fullname || u.name || u.username || u.email || 'Staff';
};

/** Reads an image file, shrinks it, returns a data URL (keeps Firestore docs small). */
export const fileToDataUrl = (file, maxSize = 1280, quality = 0.8) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
