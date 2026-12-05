import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Phone, Plus, Search, User } from 'lucide-react';
import Modal from '../ui/Modal';
import AppStorage from '../../firebase/AppStorage';
import EmptyState from '../ui/EmptyState';
import StatusBadge from './StatusBadge';
import { REPAIR_ORDERS_KEY, formatDate, money, parseJson } from '../../data/orders';

/**
 * mode="search": find customers / vehicles and see their repair history.
 * mode="create": pick an existing customer to pre-fill a new repair order,
 *                or start with a new customer.
 */
export default function SearchOrderModal({ open, onClose, mode = 'search' }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelected(null);
    AppStorage.getItem(REPAIR_ORDERS_KEY).then((raw) => {
      const list = parseJson(raw, []);
      setOrders(Array.isArray(list) ? list : []);
    });
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const map = {};
    orders.forEach((order) => {
      const c = order.customer || {};
      const v = order.vehicle || {};
      const hit =
        c.name?.toLowerCase().includes(q) ||
        c.mobile?.includes(q) ||
        v.vehicleNo?.toLowerCase().includes(q);
      if (!hit) return;
      const key = c.mobile || c.name || order.id;
      if (!map[key]) {
        map[key] = { customer: c, vehicles: new Set(), count: 0, latest: order.date };
      }
      if (v.vehicleNo) map[key].vehicles.add(v.vehicleNo);
      map[key].count += 1;
      if (new Date(order.date) > new Date(map[key].latest)) map[key].latest = order.date;
    });
    return Object.values(map).map((r) => ({ ...r, vehicles: [...r.vehicles] }));
  }, [orders, query]);

  const historyOf = (customer) =>
    orders
      .filter((o) => (o.customer?.mobile || o.customer?.name) === (customer.mobile || customer.name))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

  const pickCustomer = (result) => {
    if (mode === 'create') {
      const latest = historyOf(result.customer)[0];
      if (latest) {
        onClose();
        navigate('/orders/new', {
          state: {
            prefillData: {
              customerDetails: latest.customer,
              vehicleDetails: { ...latest.vehicle, kmReading: '' },
            },
          },
        });
      }
      return;
    }
    setSelected(result);
  };

  const openOrder = (order) => {
    onClose();
    navigate(`/orders/view/${order.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === 'create' ? 'Create Repair Order' : 'Quick Search'}
      subtitle={
        mode === 'create'
          ? 'Search an existing customer or vehicle to pre-fill details, or start fresh.'
          : 'Search by customer name, mobile number or vehicle number.'
      }
      footer={
        mode === 'create' ? (
          <button
            className="gf-btn gf-btn-primary"
            onClick={() => {
              onClose();
              navigate('/orders/new');
            }}
          >
            <Plus size={16} /> New Customer
          </button>
        ) : null
      }
    >
      <div className="gf-search" style={{ marginBottom: 16 }}>
        <Search size={17} />
        <input
          autoFocus
          placeholder="Name, mobile or vehicle no."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(null);
          }}
        />
      </div>

      {selected ? (
        <>
          <button className="gf-back" onClick={() => setSelected(null)}>
            ← Back to results
          </button>
          <div className="gf-card" style={{ marginBottom: 14 }}>
            <b>{selected.customer.name}</b>
            <div className="gf-muted">{selected.customer.mobile}</div>
            <div className="gf-muted">{selected.customer.address}</div>
          </div>
          {historyOf(selected.customer).map((order) => (
            <button key={order.id} className="gf-list-item" onClick={() => openOrder(order)}>
              <div>
                <b className="gf-jobno">{order.jobCardNo}</b>
                <div className="gf-muted">
                  {order.vehicle?.vehicleNo} • {order.vehicle?.manufacturer} {order.vehicle?.model} •{' '}
                  {formatDate(order.date)}
                </div>
              </div>
              <div className="gf-row">
                <StatusBadge status={order.status} />
                <b>{money(order.total)}</b>
                <ChevronRight size={16} />
              </div>
            </button>
          ))}
        </>
      ) : !query.trim() ? (
        <p className="gf-muted" style={{ textAlign: 'center', padding: 24 }}>
          Start typing to search.
        </p>
      ) : results.length === 0 ? (
        <EmptyState icon={Search} title="No customer found" text="Try another name, mobile or vehicle number." />
      ) : (
        results.map((r) => (
          <button key={r.customer.mobile || r.customer.name} className="gf-list-item" onClick={() => pickCustomer(r)}>
            <div>
              <div className="gf-row" style={{ gap: 8 }}>
                <User size={15} color="#00ADB5" /> <b>{r.customer.name}</b>
              </div>
              <div className="gf-row gf-muted" style={{ gap: 8, marginTop: 4 }}>
                <Phone size={13} /> {r.customer.mobile} • {r.vehicles.join(', ') || 'No vehicle'}
              </div>
            </div>
            <div className="gf-row">
              <span className="gf-muted">
                {r.count} order{r.count === 1 ? '' : 's'} • {formatDate(r.latest)}
              </span>
              <ChevronRight size={16} />
            </div>
          </button>
        ))
      )}
    </Modal>
  );
}
