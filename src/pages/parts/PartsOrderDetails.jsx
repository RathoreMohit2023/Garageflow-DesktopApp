import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Banknote, Boxes, Calendar, Phone, Receipt, TrendingUp, Warehouse } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import { VENDOR_ORDERS_KEY, formatDate, getInventoryAvailableQty, money } from '../../data/orders';

export default function PartsOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { value, loading } = useKvJson(VENDOR_ORDERS_KEY, []);
  const order = useMemo(
    () => (Array.isArray(value) ? value.find((o) => String(o.id) === String(id)) : null),
    [value, id]
  );

  if (loading) return <PageLoader />;
  if (!order) {
    return (
      <EmptyState icon={Warehouse} title="Parts order not found">
        <button className="gf-btn gf-btn-primary" onClick={() => navigate('/parts-inventory')}>
          Back to inventory
        </button>
      </EmptyState>
    );
  }

  const parts = Array.isArray(order.parts) ? order.parts : [];
  const lineTotal = (part, type) => {
    const qty = Number(part?.quantity || 1);
    const unit = Number(part?.[type] || 0);
    const key = type === 'priceWithoutGst' ? 'baseTotal' : type === 'purchasePrice' ? 'purchaseTotal' : 'sellingTotal';
    return Number(part?.[key] || unit * qty);
  };
  const baseTotal = parts.reduce((s, p) => s + lineTotal(p, 'priceWithoutGst'), 0);

  const tiles = [
    { icon: Boxes, label: 'Parts', value: parts.length, color: '#00ADB5' },
    { icon: Banknote, label: 'Purchase Total', value: money(order.purchaseTotal), color: '#FBBF24' },
    { icon: TrendingUp, label: 'Selling Potential', value: money(order.sellingTotal), color: '#10B981' },
    { icon: Receipt, label: 'Base (w/o GST)', value: money(baseTotal), color: '#38BDF8' },
  ];

  return (
    <>
      <PageHead
        back="/parts-inventory"
        title={order.vendorName || 'Parts Order'}
        subtitle={`Bill No. ${order.billNo || 'N/A'}`}
      />

      <div className="gf-grid gf-grid-4" style={{ marginBottom: 18 }}>
        {tiles.map((t) => (
          <div key={t.label} className="gf-kpi">
            <small><t.icon size={13} color={t.color} style={{ verticalAlign: -2 }} /> {t.label}</small>
            <strong>{t.value}</strong>
          </div>
        ))}
      </div>

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Vendor Details</div>
        <div className="gf-grid gf-grid-3">
          <dl className="gf-kv" style={{ gridTemplateColumns: '110px 1fr' }}>
            <dt>Vendor</dt><dd>{order.vendorName || 'N/A'}</dd>
            <dt>Contact</dt><dd><Phone size={12} /> {order.contactNumber || 'N/A'}</dd>
            <dt>Email</dt><dd>{order.email || 'N/A'}</dd>
          </dl>
          <dl className="gf-kv" style={{ gridTemplateColumns: '110px 1fr' }}>
            <dt>GST No.</dt><dd>{order.gstNumber || 'N/A'}</dd>
            <dt>Bill No.</dt><dd>{order.billNo || 'N/A'}</dd>
            <dt>Address</dt><dd>{order.address || 'N/A'}</dd>
          </dl>
          <dl className="gf-kv" style={{ gridTemplateColumns: '110px 1fr' }}>
            <dt><Calendar size={12} /> Bill Date</dt><dd>{formatDate(order.billDate)}</dd>
            <dt>Created</dt><dd>{formatDate(order.createdAt)}</dd>
          </dl>
        </div>
      </div>

      <div className="gf-table-wrap">
        <table className="gf-table">
          <thead>
            <tr>
              <th>Part</th><th>Part No.</th><th>Qty</th><th>Available</th>
              <th className="gf-right">Base</th><th className="gf-right">Purchase</th><th className="gf-right">Selling</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p, i) => (
              <tr key={p.id || i}>
                <td><b>{p.partName}</b></td>
                <td>{p.partNo}</td>
                <td>{p.quantity} {p.measurementType}</td>
                <td>{getInventoryAvailableQty(p)} {p.measurementType}</td>
                <td className="gf-right">{money(lineTotal(p, 'priceWithoutGst'))}</td>
                <td className="gf-right">{money(lineTotal(p, 'purchasePrice'))}</td>
                <td className="gf-right">{money(lineTotal(p, 'sellingPrice'))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
