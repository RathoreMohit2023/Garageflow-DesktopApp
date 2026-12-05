import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ClipboardList, LayoutGrid, List, Plus, Search, XCircle } from 'lucide-react';
import useKvJson from '../../hooks/useKvJson';
import PageHead from '../../components/ui/PageHead';
import OrderCard from '../../components/orders/OrderCard';
import StatusBadge from '../../components/orders/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import SearchOrderModal from '../../components/orders/SearchOrderModal';
import { PageLoader } from '../../components/ui/Spinner';
import {
  ORDER_TABS,
  REPAIR_ORDERS_KEY,
  countByTab,
  formatDate,
  matchesTab,
  money,
} from '../../data/orders';

export default function OrdersList() {
  const { tab: tabParam } = useParams();
  const navigate = useNavigate();
  const { value: orders, loading } = useKvJson(REPAIR_ORDERS_KEY, []);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('table');
  const [createOpen, setCreateOpen] = useState(false);

  const isCancelled = tabParam === 'cancelled';
  const tab = ORDER_TABS.find((t) => t.id === tabParam);

  const all = useMemo(() => (Array.isArray(orders) ? orders : []), [orders]);
  const counts = useMemo(() => countByTab(all), [all]);

  const list = useMemo(() => {
    const base = isCancelled
      ? all.filter((o) => o.status === 'cancelled')
      : tab
        ? all.filter((o) => matchesTab(o, tab))
        : [];
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.jobCardNo?.toLowerCase().includes(q) ||
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.mobile?.includes(q) ||
        o.vehicle?.vehicleNo?.toLowerCase().includes(q)
    );
  }, [all, tab, isCancelled, query]);

  if (!tab && !isCancelled) return <Navigate to="/orders/openOrders" replace />;
  if (loading) return <PageLoader text="Loading orders…" />;

  const open = (order) =>
    navigate(`/orders/view/${order.id}`, { state: { screenTitle: isCancelled ? 'Cancelled' : tab.title } });

  return (
    <>
      <PageHead
        title={isCancelled ? 'Cancelled Job Orders' : 'Repair Orders'}
        subtitle={`${list.length} job card${list.length === 1 ? '' : 's'}`}
        actions={
          <>
            <div className="gf-search">
              <Search size={16} />
              <input
                placeholder="Search job no, customer, vehicle…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="gf-segment">
              <button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')} title="Table">
                <List size={15} />
              </button>
              <button className={view === 'cards' ? 'active' : ''} onClick={() => setView('cards')} title="Cards">
                <LayoutGrid size={15} />
              </button>
            </div>
            <button className="gf-btn gf-btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> New Repair Order
            </button>
          </>
        }
      />

      <div className="gf-tabs">
        {ORDER_TABS.map((t) => (
          <button
            key={t.id}
            className={`gf-tab ${!isCancelled && tab?.id === t.id ? 'active' : ''}`}
            onClick={() => navigate(`/orders/${t.id}`)}
          >
            {t.label} <span className="count">{counts[t.id] || 0}</span>
          </button>
        ))}
        <button
          className={`gf-tab ${isCancelled ? 'active' : ''}`}
          onClick={() => navigate('/orders/cancelled')}
        >
          <XCircle size={15} /> Cancelled
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={isCancelled ? 'No cancelled job orders' : `No ${tab.title} found`}
          text={query ? 'Try a different search.' : 'Orders will show up here as soon as they are created.'}
        />
      ) : view === 'cards' ? (
        <div className="gf-order-grid">
          {list.map((order) => (
            <OrderCard key={order.id} order={order} onClick={() => open(order)} />
          ))}
        </div>
      ) : (
        <div className="gf-table-wrap">
          <table className="gf-table">
            <thead>
              <tr>
                <th>Job Card</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Vehicle</th>
                <th>Created By</th>
                <th>Status</th>
                <th className="gf-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {list.map((order) => (
                <tr key={order.id} className="clickable" onClick={() => open(order)}>
                  <td><b className="gf-jobno">{order.jobCardNo}</b></td>
                  <td>{formatDate(order.date)}</td>
                  <td>
                    <b>{order.customer?.name}</b>
                    <div className="gf-muted">{order.customer?.mobile}</div>
                  </td>
                  <td>
                    <b>{order.vehicle?.vehicleNo}</b>
                    <div className="gf-muted">
                      {order.vehicle?.manufacturer} {order.vehicle?.model}
                    </div>
                  </td>
                  <td>{order.createdBy || 'Unknown'}</td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="gf-right"><b>{money(order.total)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SearchOrderModal open={createOpen} onClose={() => setCreateOpen(false)} mode="create" />
    </>
  );
}
