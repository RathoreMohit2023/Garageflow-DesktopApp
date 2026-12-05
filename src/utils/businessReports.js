import AsyncStorage from "../firebase/AppStorage";

export const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const REPORT_TYPES = [
  { id: "business", label: "Business Summary", icon: "chart-box-outline" },
  { id: "labour", label: "Labour Monthly", icon: "account-hard-hat" },
  { id: "partsSales", label: "Parts Selling", icon: "cart-outline" },
  { id: "partsPurchase", label: "Parts Purchased", icon: "truck-delivery-outline" },
  { id: "jobs", label: "Job Cards", icon: "clipboard-text-outline" },
];

export const formatCurrency = (value = 0) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const getOrderDate = (order = {}) => {
  const raw = order.date || order.createdAt || order.updatedAt;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date;
};

export const getVendorOrderDate = (order = {}) => {
  const raw = order.billDate || order.createdAt;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date;
};

export const isSameMonth = (date, month, year) =>
  !!date && date.getMonth() === month && date.getFullYear() === year;

export const calcLabourBase = (labours = []) =>
  (Array.isArray(labours) ? labours : []).reduce(
    (sum, item) => sum + Number(item?.price || 0),
    0
  );

export const calcLabourGst = (labours = []) =>
  (Array.isArray(labours) ? labours : []).reduce((sum, item) => {
    const price = Number(item?.price || 0);
    const gst = Number(item?.gst || 0);
    return sum + (price * gst) / 100;
  }, 0);

export const calcLabourTotal = (labours = []) =>
  calcLabourBase(labours) + calcLabourGst(labours);

export const calcPartsSales = (parts = []) =>
  (Array.isArray(parts) ? parts : []).reduce(
    (sum, item) => sum + Number(item?.price || item?.sellingTotal || 0),
    0
  );

export const calcOrderRevenue = (order = {}) =>
  calcLabourTotal(order.labours) + calcPartsSales(order.parts);

export const calcAdvancesTotal = (payments = []) =>
  (Array.isArray(payments) ? payments : []).reduce(
    (sum, item) => sum + Number(item?.amount || 0),
    0
  );

export const loadAdvancePaymentsMap = async (repairOrders = []) => {
  const map = {};

  await Promise.all(
    (repairOrders || []).map(async (order) => {
      const jobCardNo = order?.jobCardNo;
      if (!jobCardNo) {
        map[order?.id || "unknown"] = [];
        return;
      }

      try {
        const saved = await AsyncStorage.getItem(`advancePayments_${jobCardNo}`);
        map[jobCardNo] = saved ? JSON.parse(saved) : [];
      } catch (error) {
        map[jobCardNo] = [];
      }
    })
  );

  return map;
};

export const loadBusinessRawData = async () => {
  const [repairRaw, vendorRaw] = await Promise.all([
    AsyncStorage.getItem("repairOrders"),
    AsyncStorage.getItem("vendorPartOrders"),
  ]);

  const repairOrders = repairRaw ? JSON.parse(repairRaw) : [];
  const vendorPartOrders = vendorRaw ? JSON.parse(vendorRaw) : [];
  const advancesMap = await loadAdvancePaymentsMap(
    Array.isArray(repairOrders) ? repairOrders : []
  );

  return {
    repairOrders: Array.isArray(repairOrders) ? repairOrders : [],
    vendorPartOrders: Array.isArray(vendorPartOrders) ? vendorPartOrders : [],
    advancesMap,
  };
};

export const filterOrdersByMonth = (orders, month, year, getDateFn = getOrderDate) =>
  (orders || []).filter((order) => isSameMonth(getDateFn(order), month, year));

export const buildAccountsSummary = ({
  repairOrders = [],
  vendorPartOrders = [],
  advancesMap = {},
  month,
  year,
  allTime = false,
}) => {
  const orders = allTime
    ? repairOrders
    : filterOrdersByMonth(repairOrders, month, year);
  const vendorOrders = allTime
    ? vendorPartOrders
    : filterOrdersByMonth(vendorPartOrders, month, year, getVendorOrderDate);

  let labourBase = 0;
  let labourGst = 0;
  let partsSales = 0;
  let advances = 0;
  let openJobs = 0;
  let wipJobs = 0;
  let pendingJobs = 0;
  let completedJobs = 0;
  let paymentDueJobs = 0;

  const receivables = [];

  orders.forEach((order) => {
    const labourB = calcLabourBase(order.labours);
    const labourG = calcLabourGst(order.labours);
    const parts = calcPartsSales(order.parts);
    const revenue = labourB + labourG + parts;
    const received = calcAdvancesTotal(advancesMap[order.jobCardNo] || []);
    const due = Math.max(revenue - received, 0);
    const status = order.status || "openOrders";

    labourBase += labourB;
    labourGst += labourG;
    partsSales += parts;
    advances += received;

    if (status === "openOrders") openJobs += 1;
    else if (status === "WIP") wipJobs += 1;
    else if (status === "pending" || status === "Pending") pendingJobs += 1;
    else if (status === "CompleteOrders" || status === "completed") completedJobs += 1;
    else if (status === "PaymentDue") paymentDueJobs += 1;

    if (due > 0 && status !== "cancelled") {
      receivables.push({
        id: order.id || order.jobCardNo,
        jobCardNo: order.jobCardNo || "N/A",
        customer: order?.customer?.name || "Unknown",
        vehicleNo: order?.vehicle?.vehicleNo || "N/A",
        status,
        revenue,
        received,
        due,
        date: getOrderDate(order),
      });
    }
  });

  const purchaseTotal = vendorOrders.reduce(
    (sum, order) => sum + Number(order.purchaseTotal || 0),
    0
  );
  const purchaseSellingPotential = vendorOrders.reduce(
    (sum, order) => sum + Number(order.sellingTotal || 0),
    0
  );

  const labourTotal = labourBase + labourGst;
  const totalRevenue = labourTotal + partsSales;
  const estimatedProfit = totalRevenue - purchaseTotal;
  const outstanding = receivables.reduce((sum, item) => sum + item.due, 0);

  return {
    labourBase,
    labourGst,
    labourTotal,
    partsSales,
    purchaseTotal,
    purchaseSellingPotential,
    totalRevenue,
    advances,
    outstanding,
    estimatedProfit,
    openJobs,
    wipJobs,
    pendingJobs,
    completedJobs,
    paymentDueJobs,
    jobCount: orders.length,
    vendorBillCount: vendorOrders.length,
    receivables: receivables.sort((a, b) => b.due - a.due),
    vendorOrders: vendorOrders.map((order) => ({
      id: order.id,
      vendorName: order.vendorName || "Unknown Vendor",
      billNo: order.billNo || "N/A",
      purchaseTotal: Number(order.purchaseTotal || 0),
      sellingTotal: Number(order.sellingTotal || 0),
      partsCount: order.parts?.length || 0,
      date: getVendorOrderDate(order),
    })),
  };
};

export const buildReportRows = ({
  reportType,
  repairOrders = [],
  vendorPartOrders = [],
  advancesMap = {},
  month,
  year,
}) => {
  const orders = filterOrdersByMonth(repairOrders, month, year);
  const vendorOrders = filterOrdersByMonth(
    vendorPartOrders,
    month,
    year,
    getVendorOrderDate
  );

  if (reportType === "labour") {
    const rows = [];
    orders.forEach((order) => {
      (order.labours || []).forEach((labour, index) => {
        const base = Number(labour.price || 0);
        const gst = (base * Number(labour.gst || 0)) / 100;
        rows.push({
          id: `${order.id}-labour-${labour.id || index}`,
          title: labour.name || "Labour",
          subtitle: `${order.jobCardNo || "JC"} • ${order?.customer?.name || "Customer"}`,
          meta: `GST ${Number(labour.gst || 0)}%`,
          amount: base + gst,
          secondary: `Base ${formatCurrency(base)}`,
        });
      });
    });
    return rows;
  }

  if (reportType === "partsSales") {
    const rows = [];
    orders.forEach((order) => {
      (order.parts || []).forEach((part, index) => {
        rows.push({
          id: `${order.id}-part-${part.id || index}`,
          title: part.name || part.partName || "Part",
          subtitle: `${order.jobCardNo || "JC"} • ${order?.vehicle?.vehicleNo || "Vehicle"}`,
          meta: `${part.usedQuantity || part.quantity || 1} ${part.measurementType || "Qty"}`,
          amount: Number(part.price || 0),
          secondary: part.partNo || "No part no.",
        });
      });
    });
    return rows;
  }

  if (reportType === "partsPurchase") {
    const rows = [];
    vendorOrders.forEach((order) => {
      (order.parts || []).forEach((part, index) => {
        rows.push({
          id: `${order.id}-purchase-${part.id || index}`,
          title: part.partName || "Part",
          subtitle: `${order.vendorName || "Vendor"} • Bill ${order.billNo || "N/A"}`,
          meta: `${part.quantity || 0} ${part.measurementType || "Qty"}`,
          amount: Number(part.purchaseTotal || 0),
          secondary: `Sell potential ${formatCurrency(part.sellingTotal || 0)}`,
        });
      });
    });
    return rows;
  }

  if (reportType === "jobs") {
    return orders.map((order) => {
      const revenue = calcOrderRevenue(order);
      const received = calcAdvancesTotal(advancesMap[order.jobCardNo] || []);
      return {
        id: order.id || order.jobCardNo,
        title: order.jobCardNo || "Job Card",
        subtitle: `${order?.customer?.name || "Customer"} • ${order?.vehicle?.vehicleNo || "Vehicle"}`,
        meta: (order.status || "openOrders").toUpperCase(),
        amount: revenue,
        secondary: `Received ${formatCurrency(received)}`,
      };
    });
  }

  // business summary rows
  const summary = buildAccountsSummary({
    repairOrders,
    vendorPartOrders,
    advancesMap,
    month,
    year,
    allTime: false,
  });

  return [
    {
      id: "labour",
      title: "Labour Income",
      subtitle: "Labour charges including GST",
      meta: "Revenue",
      amount: summary.labourTotal,
      secondary: `Base ${formatCurrency(summary.labourBase)}`,
    },
    {
      id: "parts-sales",
      title: "Parts Selling",
      subtitle: "Parts billed on job cards",
      meta: "Revenue",
      amount: summary.partsSales,
      secondary: `${summary.jobCount} job cards`,
    },
    {
      id: "parts-purchase",
      title: "Parts Purchased",
      subtitle: "Vendor purchase bills",
      meta: "Expense",
      amount: summary.purchaseTotal,
      secondary: `${summary.vendorBillCount} vendor bills`,
    },
    {
      id: "gst",
      title: "GST Collected",
      subtitle: "Labour GST component",
      meta: "Tax",
      amount: summary.labourGst,
      secondary: "From labour services",
    },
    {
      id: "advances",
      title: "Advances Received",
      subtitle: "Customer advance payments",
      meta: "Cash In",
      amount: summary.advances,
      secondary: `Outstanding ${formatCurrency(summary.outstanding)}`,
    },
    {
      id: "profit",
      title: "Estimated Profit",
      subtitle: "Revenue minus purchase cost",
      meta: "P&L",
      amount: summary.estimatedProfit,
      secondary: `Revenue ${formatCurrency(summary.totalRevenue)}`,
    },
  ];
};

export const buildReportShareText = ({
  reportType,
  month,
  year,
  rows = [],
  summary,
}) => {
  const typeLabel =
    REPORT_TYPES.find((item) => item.id === reportType)?.label || "Report";
  const period = `${MONTH_LABELS[month]} ${year}`;
  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  const lines = [
    "GarageFlow",
    `${typeLabel} Report`,
    `Period: ${period}`,
    "--------------------------------",
    ...rows.map(
      (row, index) =>
        `${index + 1}. ${row.title}\n   ${row.subtitle}\n   ${row.meta || ""} | ${formatCurrency(row.amount)}\n   ${row.secondary || ""}`
    ),
    "--------------------------------",
    `Total: ${formatCurrency(total)}`,
  ];

  if (summary) {
    lines.push(
      `Jobs: ${summary.jobCount}`,
      `Vendor Bills: ${summary.vendorBillCount}`,
      `Estimated Profit: ${formatCurrency(summary.estimatedProfit)}`
    );
  }

  return lines.join("\n");
};
