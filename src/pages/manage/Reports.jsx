import { useMemo, useState } from 'react';
import { Copy, Download, FileText, Printer } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import PeriodPicker from '../../components/ui/PeriodPicker';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import useBusinessData from '../../hooks/useBusinessData';
import { useCustomAlert } from '../../context/AlertContext';
import {
  MONTH_LABELS,
  REPORT_TYPES,
  buildAccountsSummary,
  buildReportRows,
  buildReportShareText,
  formatCurrency,
} from '../../utils/businessReports';
import { downloadDocumentPdf, printDocumentHtml } from '../../utils/documents/exportDocument';

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function Reports() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [reportType, setReportType] = useState('business');
  const data = useBusinessData();
  const { showSuccess, showError } = useCustomAlert();

  const rows = useMemo(
    () =>
      buildReportRows({
        reportType,
        repairOrders: data.repairOrders,
        vendorPartOrders: data.vendorPartOrders,
        advancesMap: data.advancesMap,
        month,
        year,
      }),
    [reportType, data.repairOrders, data.vendorPartOrders, data.advancesMap, month, year]
  );

  const summary = useMemo(
    () =>
      buildAccountsSummary({
        repairOrders: data.repairOrders,
        vendorPartOrders: data.vendorPartOrders,
        advancesMap: data.advancesMap,
        month,
        year,
      }),
    [data.repairOrders, data.vendorPartOrders, data.advancesMap, month, year]
  );

  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const typeLabel = REPORT_TYPES.find((t) => t.id === reportType)?.label || 'Report';
  const period = `${MONTH_LABELS[month]} ${year}`;
  const fileBase = `GarageFlow_${typeLabel.replace(/\s+/g, '_')}_${MONTH_LABELS[month]}_${year}`;

  const shift = (dir) => {
    let m = month + dir;
    let y = year;
    if (m > 11) { m = 0; y += 1; }
    if (m < 0) { m = 11; y -= 1; }
    setMonth(m);
    setYear(y);
  };

  const buildHtml = () => `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Arial,sans-serif;color:#0f172a;padding:28px}
    h1{margin:0;color:#0f172a} h2{margin:4px 0 2px;font-size:16px;color:#475569}
    table{width:100%;border-collapse:collapse;margin-top:18px}
    th,td{border-bottom:1px solid #e2e8f0;padding:8px 6px;text-align:left;font-size:12px}
    th{background:#f1f5f9} td.r,th.r{text-align:right} tfoot td{font-weight:800;border-top:2px solid #0f172a}
  </style></head><body>
    <h1>GarageFlow</h1><h2>${esc(typeLabel)} Report — ${esc(period)}</h2>
    <table><thead><tr><th>#</th><th>Item</th><th>Details</th><th>Type</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.title)}</td><td>${esc(r.subtitle)}</td><td>${esc(r.meta)}</td><td>${esc(r.secondary)}</td><td class="r">${esc(formatCurrency(r.amount))}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="5">Total</td><td class="r">${esc(formatCurrency(total))}</td></tr></tfoot></table>
  </body></html>`;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(buildReportShareText({ reportType, month, year, rows, summary }));
      showSuccess('Copied', 'Report summary copied to the clipboard.');
    } catch {
      showError('Copy Failed', 'Could not access the clipboard.');
    }
  };

  const exportCsv = () => {
    const header = ['#', 'Item', 'Details', 'Type', 'Note', 'Amount'];
    const lines = [
      header.map(csvCell).join(','),
      ...rows.map((r, i) => [i + 1, r.title, r.subtitle, r.meta, r.secondary, Number(r.amount || 0).toFixed(2)].map(csvCell).join(',')),
      ['', 'Total', '', '', '', total.toFixed(2)].map(csvCell).join(','),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileBase}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const savePdf = async () => {
    const res = await downloadDocumentPdf(buildHtml(), fileBase);
    if (res?.ok && res.path) showSuccess('PDF Saved', res.path);
    else if (res && !res.ok && !res.canceled) showError('Export Failed', res.error || 'Unable to save the PDF.');
  };

  if (data.loading) return <PageLoader text="Building report…" />;

  return (
    <>
      <PageHead
        title="Report Generation"
        subtitle="Business, labour, parts and job card reports by month."
        actions={<PeriodPicker month={month} year={year} onShift={shift} />}
      />

      <div className="gf-tabs" style={{ marginBottom: 16 }}>
        {REPORT_TYPES.map((t) => (
          <button key={t.id} className={`gf-tab ${reportType === t.id ? 'active' : ''}`} onClick={() => setReportType(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="gf-row" style={{ justifyContent: 'space-between', margin: '0 0 14px', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <b>{typeLabel}</b> <span className="gf-muted">• {period} • {rows.length} rows</span>
        </div>
        <div className="gf-actions">
          <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={copyText}><Copy size={14} /> Copy</button>
          <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={exportCsv}><Download size={14} /> CSV</button>
          <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => printDocumentHtml(buildHtml())}><Printer size={14} /> Print</button>
          <button className="gf-btn gf-btn-teal gf-btn-sm" onClick={savePdf}><FileText size={14} /> Save PDF</button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="No data for this period" text="Try another month or report type." />
      ) : (
        <div className="gf-table-wrap">
          <table className="gf-table">
            <thead>
              <tr><th>#</th><th>Item</th><th>Details</th><th>Type</th><th>Note</th><th className="gf-right">Amount</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td>
                  <td><b>{r.title}</b></td>
                  <td>{r.subtitle}</td>
                  <td>{r.meta}</td>
                  <td className="gf-muted">{r.secondary}</td>
                  <td className="gf-right"><b>{formatCurrency(r.amount)}</b></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5} style={{ padding: '14px 16px', fontWeight: 800 }}>Total</td>
                <td className="gf-right" style={{ padding: '14px 16px' }}><b>{formatCurrency(total)}</b></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
