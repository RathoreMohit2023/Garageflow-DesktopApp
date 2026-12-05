import { useMemo, useState } from 'react';
import PageHead from '../../components/ui/PageHead';
import PeriodPicker from '../../components/ui/PeriodPicker';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import useBusinessData from '../../hooks/useBusinessData';
import { buildAccountsSummary, formatCurrency } from '../../utils/businessReports';
import { formatDate } from '../../data/orders';

export default function Accounts() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [allTime, setAllTime] = useState(false);
  const data = useBusinessData();

  const summary = useMemo(
    () =>
      buildAccountsSummary({
        repairOrders: data.repairOrders,
        vendorPartOrders: data.vendorPartOrders,
        advancesMap: data.advancesMap,
        month,
        year,
        allTime,
      }),
    [data.repairOrders, data.vendorPartOrders, data.advancesMap, month, year, allTime]
  );

  const shift = (dir) => {
    let m = month + dir;
    let y = year;
    if (m > 11) { m = 0; y += 1; }
    if (m < 0) { m = 11; y -= 1; }
    setMonth(m);
    setYear(y);
    setAllTime(false);
  };

  if (data.loading) return <PageLoader text="Calculating accounts…" />;

  const kpis = [
    ['Total Revenue', formatCurrency(summary.totalRevenue), 'Labour + parts billed'],
    ['Labour Income', formatCurrency(summary.labourTotal), `GST ${formatCurrency(summary.labourGst)}`],
    ['Parts Selling', formatCurrency(summary.partsSales), 'From job cards'],
    ['Parts Purchased', formatCurrency(summary.purchaseTotal), `${summary.vendorBillCount} vendor bills`],
    ['Advances Received', formatCurrency(summary.advances), 'Customer payments'],
    ['Outstanding Due', formatCurrency(summary.outstanding), `${summary.receivables.length} open balances`],
    ['GST Collected', formatCurrency(summary.labourGst), 'Labour GST component'],
    ['Est. Profit', formatCurrency(summary.estimatedProfit), 'Revenue - purchases'],
  ];

  const statuses = [
    ['Open', summary.openJobs],
    ['WIP', summary.wipJobs],
    ['Pending', summary.pendingJobs],
    ['Payment Due', summary.paymentDueJobs],
    ['Completed', summary.completedJobs],
    ['Total Jobs', summary.jobCount],
  ];

  return (
    <>
      <PageHead
        title="Accounts"
        subtitle="Accountant / CA desk — revenue, purchases, GST and receivables."
        actions={<PeriodPicker month={month} year={year} allTime={allTime} onShift={shift} onAllTime={() => setAllTime((v) => !v)} />}
      />

      <div className="gf-grid gf-grid-4" style={{ marginBottom: 18 }}>
        {kpis.map(([label, value, hint]) => (
          <div className="gf-kpi" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
            <span>{hint}</span>
          </div>
        ))}
      </div>

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Job Status Snapshot</div>
        <div className="gf-row" style={{ flexWrap: 'wrap', gap: 10 }}>
          {statuses.map(([label, count]) => (
            <Badge key={label} tone="teal">{label} {count}</Badge>
          ))}
        </div>
      </div>

      <div className="gf-grid gf-grid-2">
        <div className="gf-card">
          <div className="gf-card-title">Receivables (Outstanding)</div>
          {summary.receivables.length === 0 ? (
            <p className="gf-muted">No outstanding balances for this period.</p>
          ) : (
            summary.receivables.map((r) => (
              <div className="gf-item-row" key={r.id}>
                <div>
                  <b>{r.jobCardNo} • {r.customer}</b>
                  <small>{r.vehicleNo} • {r.date ? formatDate(r.date) : 'N/A'}</small>
                  <small>Billed {formatCurrency(r.revenue)} • Received {formatCurrency(r.received)}</small>
                </div>
                <b style={{ color: '#F87171' }}>{formatCurrency(r.due)}</b>
              </div>
            ))
          )}
        </div>

        <div className="gf-card">
          <div className="gf-card-title">Vendor Purchase Bills</div>
          {summary.vendorOrders.length === 0 ? (
            <p className="gf-muted">No vendor bills for this period.</p>
          ) : (
            summary.vendorOrders.map((v) => (
              <div className="gf-item-row" key={v.id}>
                <div>
                  <b>{v.vendorName}</b>
                  <small>Bill {v.billNo} • {v.partsCount} parts • {v.date ? formatDate(v.date) : 'N/A'}</small>
                </div>
                <b>{formatCurrency(v.purchaseTotal)}</b>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
