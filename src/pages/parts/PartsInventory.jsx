import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Warehouse } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import EmptyState from '../../components/ui/EmptyState';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import { VENDOR_ORDERS_KEY, formatDate, getInventoryAvailableQty, money } from '../../data/orders';

export default function PartsInventory() {
  const navigate = useNavigate();
  const { value, loading } = useKvJson(VENDOR_ORDERS_KEY, []);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('bills'); // bills | stock

  const orders = useMemo(() => (Array.isArray(value) ? value : []), [value]);

  const bills = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) => o.vendorName?.toLowerCase().includes(q) || o.billNo?.toLowerCase().includes(q)
    );
  }, [orders, query]);

  const stock = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .flatMap((o) =>
        (o.parts || []).map((p) => ({ ...p, vendorName: o.vendorName, billNo: o.billNo, orderId: o.id }))
      )
      .filter(
        (p) => !q || p.partName?.toLowerCase().includes(q) || p.partNo?.toLowerCase().includes(q)
      );
  }, [orders, query]);

  if (loading) return <PageLoader text="Loading inventory…" />;

  return (
    <>
      <PageHead
        title="Parts Inventory"
        subtitle={`${orders.length} vendor bill${orders.length === 1 ? '' : 's'}`}
        actions={
          <>
            <div className="gf-search">
              <Search size={16} />
              <input
                placeholder={view === 'bills' ? 'Search vendor or bill no…' : 'Search part name or number…'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="gf-segment">
              <button className={view === 'bills' ? 'active' : ''} onClick={() => setView('bills')}>Vendor Bills</button>
              <button className={view === 'stock' ? 'active' : ''} onClick={() => setView('stock')}>Stock</button>
            </div>
            <button className="gf-btn gf-btn-primary" onClick={() => navigate('/parts-order/new')}>
              <Plus size={16} /> Create Parts Order
            </button>
          </>
        }
      />

      {view === 'bills' ? (
        bills.length === 0 ? (
          <EmptyState icon={Warehouse} title="No parts orders found" text="Create a parts order to start your inventory." />
        ) : (
          <div className="gf-table-wrap">
            <table className="gf-table">
              <thead>
                <tr>
                  <th>Vendor</th><th>Bill No.</th><th>Bill Date</th><th>Created</th><th>Parts</th>
                  <th className="gf-right">Purchase Total</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => navigate(`/parts-inventory/${o.id}`)}>
                    <td><b>{o.vendorName || 'Unknown Vendor'}</b></td>
                    <td>{o.billNo || 'N/A'}</td>
                    <td>{formatDate(o.billDate)}</td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td><Badge tone="teal">{o.parts?.length || 0} Parts</Badge></td>
                    <td className="gf-right"><b>{money(o.purchaseTotal)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : stock.length === 0 ? (
        <EmptyState icon={Warehouse} title="No parts in stock" />
      ) : (
        <div className="gf-table-wrap">
          <table className="gf-table">
            <thead>
              <tr>
                <th>Part</th><th>Part No.</th><th>Vendor / Bill</th><th>Available</th>
                <th className="gf-right">Purchase</th><th className="gf-right">Selling</th>
              </tr>
            </thead>
            <tbody>
              {stock.map((p, i) => {
                const avail = getInventoryAvailableQty(p);
                return (
                  <tr key={`${p.orderId}-${p.id}-${i}`}>
                    <td><b>{p.partName}</b></td>
                    <td>{p.partNo}</td>
                    <td>{p.vendorName}<div className="gf-muted">Bill {p.billNo}</div></td>
                    <td>
                      <Badge tone={avail <= 0 ? 'red' : avail < 3 ? 'amber' : 'green'}>
                        {avail} {p.measurementType}
                      </Badge>
                    </td>
                    <td className="gf-right">{money(p.purchasePrice)}</td>
                    <td className="gf-right">{money(p.sellingPrice)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
