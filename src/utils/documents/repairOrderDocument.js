import {
  calcLabourBase,
  calcLabourGst,
  calcLabourTotal,
  calcPartsSales,
  formatCurrency,
} from "../businessReports";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const money = (value) => escapeHtml(formatCurrency(value));

const detailRow = (label, value) => {
  if (value == null || String(value).trim() === "") return "";
  return `
    <tr>
      <td class="detail-label">${escapeHtml(label)}</td>
      <td class="detail-value">${escapeHtml(value)}</td>
    </tr>
  `;
};

const vehicleDisplayName = (vehicle = {}) => {
  const parts = [vehicle.manufacturer, vehicle.model, vehicle.year]
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  return parts.join(" ") || "—";
};

const normalizeLogoSrc = (logo) => {
  if (!logo) return "";
  if (String(logo).startsWith("data:") || String(logo).startsWith("http")) {
    return logo;
  }
  if (String(logo).startsWith("file://")) return logo;
  return `file://${logo}`;
};

/**
 * Professional print/PDF stylesheet.
 * Layout: workshop (left) | doc type (center) | logo (right)
 * then date / job no, vehicle | customer, labour, parts, totals, signature, remarks.
 */
const documentStyles = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 11.5px;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    padding: 26px 30px 32px;
    max-width: 820px;
    margin: 0 auto;
  }
  .top-accent {
    height: 5px;
    border-radius: 999px;
    background: linear-gradient(90deg, #0f172a 0%, #00adb5 55%, #fbbf24 100%);
    margin-bottom: 20px;
  }

  /* ---- Header: workshop | title | logo ---- */
  .header-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 18px;
  }
  .header-table td {
    vertical-align: middle;
    padding: 0;
  }
  .header-workshop {
    width: 36%;
    padding-right: 14px !important;
  }
  .header-title {
    width: 28%;
    text-align: center;
    padding: 0 10px !important;
  }
  .header-logo {
    width: 36%;
    text-align: right;
    padding-left: 14px !important;
  }
  .workshop-name {
    margin: 0 0 6px;
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.2px;
  }
  .workshop-line {
    margin: 0 0 3px;
    color: #475569;
    font-size: 11px;
    line-height: 1.4;
  }
  .workshop-gst {
    margin: 6px 0 0;
    display: inline-block;
    padding: 3px 8px;
    border-radius: 6px;
    background: #f0fdfa;
    color: #0f766e;
    font-size: 10.5px;
    font-weight: 700;
  }
  .doc-type {
    margin: 0;
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    line-height: 1.2;
  }
  .doc-type-sub {
    margin: 6px 0 0;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1.4px;
    text-transform: uppercase;
    color: #00adb5;
  }
  .logo-box {
    display: inline-block;
    width: 78px;
    height: 78px;
    border-radius: 14px;
    overflow: hidden;
    background: #0f172a;
    border: 1px solid #e2e8f0;
    text-align: center;
    line-height: 78px;
    vertical-align: middle;
  }
  .logo-box img {
    width: 78px;
    height: 78px;
    object-fit: contain;
    background: #fff;
  }
  .logo-fallback {
    color: #5eead4;
    font-size: 22px;
    font-weight: 800;
  }

  /* ---- Date / Job meta ---- */
  .meta-row {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
  }
  .meta-row td {
    padding: 10px 14px;
    font-size: 12px;
    color: #334155;
  }
  .meta-row .meta-label {
    color: #64748b;
    font-weight: 600;
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    margin-right: 6px;
  }
  .meta-row .meta-value {
    font-weight: 800;
    color: #0f172a;
  }
  .meta-row .right { text-align: right; }

  /* ---- Panels ---- */
  .grid-2 {
    width: 100%;
    border-collapse: separate;
    border-spacing: 12px 0;
    margin: 0 -12px 16px;
  }
  .grid-2 > tbody > tr > td {
    width: 50%;
    vertical-align: top;
  }
  .panel {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    background: #ffffff;
  }
  .panel-header {
    padding: 9px 14px;
    background: #0f172a;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.9px;
    text-transform: uppercase;
  }
  .panel-header.teal { background: #0f766e; }
  .panel-body { padding: 6px 2px 8px; }
  .detail-table { width: 100%; border-collapse: collapse; }
  .detail-label {
    width: 36%;
    padding: 5px 12px;
    color: #64748b;
    font-size: 10.5px;
    font-weight: 600;
    vertical-align: top;
  }
  .detail-value {
    padding: 5px 12px;
    color: #0f172a;
    font-size: 11.5px;
    font-weight: 700;
    vertical-align: top;
  }

  /* ---- Sections / tables ---- */
  .section {
    margin-bottom: 16px;
  }
  .section-title {
    margin: 0 0 8px;
    padding-bottom: 6px;
    border-bottom: 2px solid #00adb5;
    font-size: 12px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .items-table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
  }
  .items-table th {
    background: #0f172a;
    color: #f8fafc;
    text-align: left;
    padding: 9px 11px;
    font-size: 10px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    font-weight: 700;
  }
  .items-table td {
    padding: 9px 11px;
    border-bottom: 1px solid #f1f5f9;
    color: #0f172a;
    font-size: 11.5px;
  }
  .items-table tbody tr:nth-child(even) td { background: #f8fafc; }
  .items-table tr:last-child td { border-bottom: none; }
  .text-right { text-align: right; }
  .muted { color: #64748b; font-weight: 600; font-size: 10.5px; }
  .empty-row td {
    text-align: center;
    color: #94a3b8;
    padding: 16px 12px;
    font-style: italic;
    background: #fff !important;
  }

  /* ---- Totals ---- */
  .totals-wrap {
    width: 100%;
    margin: 4px 0 18px;
  }
  .totals-card {
    width: 300px;
    margin-left: auto;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    border-collapse: collapse;
  }
  .totals-card td {
    padding: 8px 14px;
    border-bottom: 1px solid #f1f5f9;
    color: #475569;
    font-size: 11.5px;
  }
  .totals-card tr:last-child td { border-bottom: none; }
  .totals-card .label { text-align: left; font-weight: 600; }
  .totals-card .amount { text-align: right; font-weight: 700; color: #0f172a; }
  .totals-card tr.grand td {
    background: #0f172a;
    color: #ffffff;
    font-weight: 800;
    font-size: 13.5px;
  }
  .totals-card tr.due td {
    background: #fff7ed;
    color: #9a3412;
    font-weight: 800;
  }

  /* ---- Signature / remarks / bank ---- */
  .signature-card, .notes-card, .bank-card {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px;
    margin-bottom: 14px;
    background: #ffffff;
  }
  .signature-card h4, .notes-card h4, .bank-card h4 {
    margin: 0 0 10px;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: #0f172a;
    font-weight: 800;
  }
  .signature-img {
    max-width: 240px;
    max-height: 100px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #fff;
    padding: 6px;
  }
  .notes-body {
    color: #475569;
    font-size: 12px;
    line-height: 1.5;
  }
  .bank-grid { width: 100%; border-collapse: collapse; }
  .bank-grid td { padding: 5px 0; font-size: 11.5px; }
  .bank-grid .label { width: 38%; color: #64748b; font-weight: 600; }
  .bank-grid .value { color: #0f172a; font-weight: 700; }
  .thanks {
    margin-top: 8px;
    color: #0f766e;
    font-weight: 700;
    font-size: 11.5px;
  }

  .footer {
    width: 100%;
    margin-top: 18px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    color: #94a3b8;
    font-size: 9.5px;
    border-collapse: collapse;
  }
  .footer td { padding: 0; }
`;

const renderLogo = (garage = {}) => {
  const logoSrc = normalizeLogoSrc(garage.logo);
  const initials = String(garage.name || "GF")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return `
    <div class="logo-box">
      ${
        logoSrc
          ? `<img src="${escapeHtml(logoSrc)}" alt="Workshop logo" />`
          : `<span class="logo-fallback">${escapeHtml(initials || "GF")}</span>`
      }
    </div>
  `;
};

const renderWorkshopDetails = (garage = {}) => {
  const lines = [
    garage.address,
    [garage.contact ? `Tel: ${garage.contact}` : "", garage.email ? `Email: ${garage.email}` : ""]
      .filter(Boolean)
      .join("  ·  "),
  ].filter((line) => line && String(line).trim());

  return `
    <h2 class="workshop-name">${escapeHtml(garage.name || "GarageFlow Workshop")}</h2>
    ${lines.map((line) => `<p class="workshop-line">${escapeHtml(line)}</p>`).join("")}
    ${garage.gstNo ? `<span class="workshop-gst">GSTIN: ${escapeHtml(garage.gstNo)}</span>` : ""}
  `;
};

const renderCustomerPanel = (customer = {}) => `
  <div class="panel">
    <div class="panel-header">Customer Details</div>
    <div class="panel-body">
      <table class="detail-table">
        ${detailRow("Name", customer.name)}
        ${detailRow("Contact No", customer.mobile || customer.phone || customer.contact)}
        ${detailRow("Email", customer.email)}
        ${detailRow("Address", customer.address)}
        ${detailRow("GST No", customer.gstNo || customer["GST No."])}
        ${detailRow(
          "Insurance",
          customer.insuranceCompany ||
            customer["Insurance Company Name"] ||
            customer.insuranceNo ||
            customer["Insurance No."]
        )}
      </table>
    </div>
  </div>
`;

const renderVehiclePanel = (vehicle = {}) => `
  <div class="panel">
    <div class="panel-header teal">Vehicle Details</div>
    <div class="panel-body">
      <table class="detail-table">
        ${detailRow("Vehicle No", vehicle.vehicleNo)}
        ${detailRow("Vehicle", vehicleDisplayName(vehicle))}
        ${detailRow("KM Reading", vehicle.kmReading)}
        ${detailRow("Fuel Type", vehicle.fuelType)}
        ${detailRow("Color", vehicle.color || vehicle["Vehicle Color"])}
        ${detailRow("Chassis No", vehicle.chassisNo || vehicle["Chassis number"])}
        ${detailRow("Engine No", vehicle.engineNo || vehicle["EngineNO."])}
      </table>
    </div>
  </div>
`;

const renderLabourRows = (labours = []) => {
  if (!labours.length) {
    return `<tr class="empty-row"><td colspan="4">No labour services added</td></tr>`;
  }

  return labours
    .map((item, index) => {
      const price = Number(item.price || 0);
      const gst = Number(item.gst || 0);
      const lineTotal = price + (price * gst) / 100;
      return `
        <tr>
          <td style="width:36px;">${index + 1}</td>
          <td>
            <div>${escapeHtml(item.name || "Labour")}</div>
            ${gst ? `<div class="muted">GST ${escapeHtml(gst)}%</div>` : ""}
          </td>
          <td class="text-right">${money(price)}</td>
          <td class="text-right">${money(lineTotal)}</td>
        </tr>
      `;
    })
    .join("");
};

const renderPartsRows = (parts = []) => {
  if (!parts.length) {
    return `<tr class="empty-row"><td colspan="5">No parts added</td></tr>`;
  }

  return parts
    .map((item, index) => {
      const qty = Number(item.usedQuantity || item.qty || 1);
      const unit = Number(item.unitPrice || 0);
      const total = Number(item.price || unit * qty || 0);
      return `
        <tr>
          <td style="width:36px;">${index + 1}</td>
          <td>
            <div>${escapeHtml(item.name || "Part")}</div>
            ${item.partNo ? `<div class="muted">Part No: ${escapeHtml(item.partNo)}</div>` : ""}
          </td>
          <td class="text-right">${escapeHtml(qty)}</td>
          <td class="text-right">${money(unit || total / (qty || 1))}</td>
          <td class="text-right">${money(total)}</td>
        </tr>
      `;
    })
    .join("");
};

const renderLabourSection = (labours = []) => `
  <div class="section">
    <div class="section-title">Labour Details</div>
    <table class="items-table">
      <thead>
        <tr>
          <th style="width:36px;">#</th>
          <th>Service</th>
          <th class="text-right">Price</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>${renderLabourRows(labours)}</tbody>
    </table>
  </div>
`;

const renderPartsSection = (parts = []) => `
  <div class="section">
    <div class="section-title">Parts Details</div>
    <table class="items-table">
      <thead>
        <tr>
          <th style="width:36px;">#</th>
          <th>Part</th>
          <th class="text-right">Qty</th>
          <th class="text-right">Unit</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>${renderPartsRows(parts)}</tbody>
    </table>
  </div>
`;

const renderTotals = ({
  labourBase,
  labourGst,
  labourTotal,
  partsTotal,
  grandTotal,
  advanceTotal,
  dueAmount,
  showDue = false,
}) => `
  <div class="totals-wrap">
    <table class="totals-card">
      ${
        labourTotal > 0
          ? `
            <tr><td class="label">Labour</td><td class="amount">${money(labourBase)}</td></tr>
            ${
              labourGst > 0
                ? `<tr><td class="label">Labour GST</td><td class="amount">${money(labourGst)}</td></tr>`
                : ""
            }
          `
          : ""
      }
      ${
        partsTotal > 0
          ? `<tr><td class="label">Parts</td><td class="amount">${money(partsTotal)}</td></tr>`
          : ""
      }
      <tr class="grand"><td class="label">Grand Total</td><td class="amount">${money(grandTotal)}</td></tr>
      ${
        advanceTotal > 0
          ? `<tr><td class="label">Advance Received</td><td class="amount">${money(advanceTotal)}</td></tr>`
          : ""
      }
      ${
        showDue
          ? `<tr class="due"><td class="label">Balance Due</td><td class="amount">${money(dueAmount)}</td></tr>`
          : ""
      }
    </table>
  </div>
`;

const renderSignature = (signature) => {
  if (!signature) {
    return `
      <div class="signature-card">
        <h4>Customer Signature</h4>
        <p class="muted">Signature will be captured on the GarageFlow mobile app.</p>
      </div>
    `;
  }

  return `
    <div class="signature-card">
      <h4>Customer Signature</h4>
      <img class="signature-img" src="${escapeHtml(signature)}" alt="Customer signature" />
      <p class="muted" style="margin-top:8px;">Signed digitally on GarageFlow mobile</p>
    </div>
  `;
};

const renderRemarks = (remarks) => {
  if (!remarks || !String(remarks).trim()) {
    return `
      <div class="notes-card">
        <h4>Remarks</h4>
        <p class="muted">No remarks added.</p>
      </div>
    `;
  }
  return `
    <div class="notes-card">
      <h4>Remarks</h4>
      <div class="notes-body">${escapeHtml(remarks)}</div>
    </div>
  `;
};

const renderBankDetails = (garage = {}) => {
  const rows = [
    ["Bank Name", garage.bankname],
    ["Account Holder", garage.accountHolderName],
    ["Account No", garage.accountNo],
    ["IFSC Code", garage.ifscCode],
    ["UPI ID", garage.upiID],
  ].filter(([, value]) => value && String(value).trim());

  if (!rows.length) return "";

  return `
    <div class="bank-card">
      <h4>Payment Details</h4>
      <table class="bank-grid">
        ${rows
          .map(
            ([label, value]) => `
              <tr>
                <td class="label">${escapeHtml(label)}</td>
                <td class="value">${escapeHtml(value)}</td>
              </tr>
            `
          )
          .join("")}
      </table>
      <p class="thanks">Please make payment using the details above. Thank you for your business.</p>
    </div>
  `;
};

const wrapDocument = ({ title, badge, order, garage, bodyHtml }) => `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>${documentStyles}</style>
  </head>
  <body>
    <div class="page">
      <div class="top-accent"></div>

      <table class="header-table">
        <tr>
          <td class="header-workshop">
            ${renderWorkshopDetails(garage)}
          </td>
          <td class="header-title">
            <p class="doc-type">${escapeHtml(title)}</p>
            <p class="doc-type-sub">${escapeHtml(badge || title)}</p>
          </td>
          <td class="header-logo">
            ${renderLogo(garage)}
          </td>
        </tr>
      </table>

      <table class="meta-row">
        <tr>
          <td>
            <span class="meta-label">Date</span>
            <span class="meta-value">${escapeHtml(formatDate(order?.date))}</span>
          </td>
          <td class="right">
            <span class="meta-label">Job No</span>
            <span class="meta-value">${escapeHtml(order?.jobCardNo || "—")}</span>
          </td>
        </tr>
      </table>

      ${bodyHtml}

      <table class="footer">
        <tr>
          <td>${escapeHtml(garage?.name || "GarageFlow")} · Generated ${escapeHtml(formatDateTime(new Date()))}</td>
          <td style="text-align:right;">GarageFlow · Professional workshop document</td>
        </tr>
      </table>
    </div>
  </body>
</html>
`;

const getOrderMoneySummary = (order = {}, advances = []) => {
  const labours = Array.isArray(order.labours) ? order.labours : [];
  const parts = Array.isArray(order.parts) ? order.parts : [];
  const labourBase = calcLabourBase(labours);
  const labourGst = calcLabourGst(labours);
  const labourTotal = calcLabourTotal(labours);
  const partsTotal = calcPartsSales(parts);
  const computedTotal = labourTotal + partsTotal;
  const grandTotal = Number(order.total || computedTotal || 0);
  const advanceTotal = (Array.isArray(advances) ? advances : []).reduce(
    (sum, item) => sum + Number(item?.amount || 0),
    0
  );
  const dueAmount = Math.max(grandTotal - advanceTotal, 0);

  return {
    labours,
    parts,
    labourBase,
    labourGst,
    labourTotal,
    partsTotal,
    grandTotal,
    advanceTotal,
    dueAmount,
  };
};

const renderSharedBody = ({ order, summary, showDue, includeBank, garage }) => `
  <table class="grid-2"><tr>
    <td>${renderVehiclePanel(order.vehicle)}</td>
    <td>${renderCustomerPanel(order.customer)}</td>
  </tr></table>

  ${renderLabourSection(summary.labours)}
  ${renderPartsSection(summary.parts)}
  ${renderTotals({ ...summary, showDue })}
  ${renderSignature(order.signature)}
  ${renderRemarks(order.remarks)}
  ${includeBank ? renderBankDetails(garage) : ""}
`;

export const buildRepairOrderHtml = ({ order = {}, garage = {}, advances = [] }) => {
  const summary = getOrderMoneySummary(order, advances);

  return wrapDocument({
    title: "Repair Order",
    badge: "Repair & Order",
    order,
    garage,
    bodyHtml: renderSharedBody({
      order,
      summary,
      showDue: summary.advanceTotal > 0,
      includeBank: false,
      garage,
    }),
  });
};

export const buildInvoiceHtml = ({ order = {}, garage = {}, advances = [] }) => {
  const summary = getOrderMoneySummary(order, advances);

  return wrapDocument({
    title: "Invoice",
    badge: "Tax Invoice",
    order,
    garage,
    bodyHtml: renderSharedBody({
      order,
      summary,
      showDue: true,
      includeBank: true,
      garage,
    }),
  });
};

export const buildAdvanceSlipHtml = ({
  order = {},
  garage = {},
  advances = [],
  slipIndex = null,
}) => {
  const list = Array.isArray(advances) ? advances : [];
  const focused =
    slipIndex != null && list[slipIndex] ? [list[slipIndex]] : list;
  const summaryAll = getOrderMoneySummary(order, list);
  const summaryFocused = getOrderMoneySummary(order, focused);
  const isSingle = focused.length === 1 && (slipIndex != null || list.length === 1);

  const rows = focused
    .map(
      (payment, index) => `
        <tr>
          <td style="width:36px;">${(slipIndex != null ? slipIndex : index) + 1}</td>
          <td>${escapeHtml(formatDate(payment.date))}</td>
          <td>${escapeHtml(payment.customer || order?.customer?.name || "—")}</td>
          <td>${escapeHtml(payment.vehicle || order?.vehicle?.vehicleNo || "—")}</td>
          <td class="text-right">${money(payment.amount)}</td>
        </tr>
      `
    )
    .join("");

  const bodyHtml = `
    <table class="grid-2"><tr>
      <td>${renderVehiclePanel(order.vehicle)}</td>
      <td>${renderCustomerPanel(order.customer)}</td>
    </tr></table>

    <div class="section">
      <div class="section-title">${isSingle ? "Advance Received" : "Advance Payments"}</div>
      <table class="items-table">
        <thead>
          <tr>
            <th style="width:36px;">#</th>
            <th>Date</th>
            <th>Customer</th>
            <th>Vehicle</th>
            <th class="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${
            rows ||
            `<tr class="empty-row"><td colspan="5">No advance payments recorded</td></tr>`
          }
        </tbody>
      </table>
    </div>

    <div class="totals-wrap">
      <table class="totals-card">
        <tr><td class="label">Job Total</td><td class="amount">${money(summaryAll.grandTotal)}</td></tr>
        ${
          isSingle
            ? `<tr class="grand"><td class="label">This Advance</td><td class="amount">${money(summaryFocused.advanceTotal)}</td></tr>`
            : ""
        }
        <tr><td class="label">Total Advance</td><td class="amount">${money(summaryAll.advanceTotal)}</td></tr>
        <tr class="due"><td class="label">Balance Due</td><td class="amount">${money(summaryAll.dueAmount)}</td></tr>
      </table>
    </div>
  `;

  return wrapDocument({
    title: isSingle ? "Advance Slip" : "Advance Summary",
    badge:
      isSingle && slipIndex != null
        ? `Advance Slip #${slipIndex + 1}`
        : "Advance Slip",
    order,
    garage,
    bodyHtml,
  });
};

/** Open / WIP / Pending → repair order. Payment Due / Completed → repair order + invoice choice. */
export const getAvailableDocumentTypes = (order = {}) => {
  const status = String(order?.status || "openOrders");
  if (
    status === "paymentDue" ||
    status === "PaymentDue" ||
    status === "completeOrders" ||
    status === "CompleteOrders" ||
    status === "completed"
  ) {
    return ["repair_order", "invoice"];
  }
  return ["repair_order"];
};

export const resolveDocumentTypeForOrder = (order = {}) => {
  const available = getAvailableDocumentTypes(order);
  return available.includes("invoice") ? "invoice" : "repair_order";
};

export const buildOrderDocumentHtml = ({
  order,
  garage,
  advances,
  documentType,
}) => {
  const type = documentType || resolveDocumentTypeForOrder(order);
  if (type === "invoice") {
    return buildInvoiceHtml({ order, garage, advances });
  }
  if (type === "advance_slip") {
    return buildAdvanceSlipHtml({ order, garage, advances });
  }
  return buildRepairOrderHtml({ order, garage, advances });
};
