import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ClipboardList, IndianRupee, Wrench } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import EmptyState from '../../components/ui/EmptyState';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import LocalStore from '../../firebase/localStore';
import { REPAIR_ORDERS_KEY, getPartApprovalStatus, money, orderStatus, orderTotalOf } from '../../data/orders';

const FILTERS = ['All', 'Unread', 'Orders', 'Payments', 'Parts'];
const READ_KEY = 'readNotifications';

const TYPE_META = {
  order: { icon: ClipboardList, color: '#00ADB5', tone: 'teal', badge: 'Order' },
  payment: { icon: IndianRupee, color: '#FBBF24', tone: 'amber', badge: 'Payment' },
  parts: { icon: Wrench, color: '#38BDF8', tone: 'sky', badge: 'Parts' },
};

const timeAgo = (ts) => {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
};

const groupOf = (ts) => {
  const days = Math.floor((Date.now() - ts) / 86400000);
  return days < 1 ? 'Today' : days < 2 ? 'Yesterday' : 'Earlier';
};

/** Notifications are derived live from the workshop's job cards. */
function buildNotifications(orders) {
  const list = [];
  orders.forEach((o) => {
    const ts = new Date(o.updatedAt || o.createdAt || o.date || 0).getTime() || 0;
    const vehicle = o.vehicle?.vehicleNo || 'N/A';
    const customer = o.customer?.name || 'customer';
    const status = orderStatus(o);
    const base = { orderId: o.id, ts };

    list.push({
      ...base,
      id: `order-${o.id}-${status}`,
      type: 'order',
      title: status === 'cancelled' ? 'Repair Order Cancelled' : 'Repair Order Update',
      message: `Job card ${o.jobCardNo || ''} for ${vehicle} — ${customer} is now ${status}.`,
    });
    if (status === 'PaymentDue') {
      list.push({
        ...base,
        id: `pay-${o.id}`,
        type: 'payment',
        title: 'Payment Due Reminder',
        message: `Invoice for ${o.jobCardNo} is pending. Order total: ${money(orderTotalOf(o.labours, o.parts))}.`,
      });
    }
    const waiting = (o.parts || []).filter((p) => getPartApprovalStatus(p) === 'Reserved');
    if (waiting.length && ['openOrders', 'WIP', 'pending'].includes(status)) {
      list.push({
        ...base,
        id: `parts-${o.id}-${waiting.length}`,
        type: 'parts',
        title: 'Parts Approval Required',
        message: `${waiting.length} part(s) on ${o.jobCardNo} are waiting for approval.`,
      });
    }
  });
  return list.sort((a, b) => b.ts - a.ts).slice(0, 60);
}

export default function Notifications() {
  const navigate = useNavigate();
  const { value, loading } = useKvJson(REPAIR_ORDERS_KEY, []);
  const [filter, setFilter] = useState('All');
  const [read, setRead] = useState([]);

  useEffect(() => {
    LocalStore.getItem(READ_KEY).then((raw) => {
      try {
        setRead(JSON.parse(raw || '[]'));
      } catch {
        setRead([]);
      }
    });
  }, []);

  const persistRead = (ids) => {
    setRead(ids);
    LocalStore.setItem(READ_KEY, JSON.stringify(ids.slice(-500)));
  };

  const all = useMemo(() => buildNotifications(Array.isArray(value) ? value : []), [value]);
  const unreadCount = all.filter((n) => !read.includes(n.id)).length;

  const visible = all.filter((n) => {
    if (filter === 'Unread') return !read.includes(n.id);
    if (filter === 'Orders') return n.type === 'order';
    if (filter === 'Payments') return n.type === 'payment';
    if (filter === 'Parts') return n.type === 'parts';
    return true;
  });

  const groups = ['Today', 'Yesterday', 'Earlier']
    .map((g) => ({ g, items: visible.filter((n) => groupOf(n.ts) === g) }))
    .filter((x) => x.items.length);

  if (loading) return <PageLoader />;

  return (
    <>
      <PageHead
        title="Notifications"
        subtitle={`${unreadCount} unread`}
        actions={
          <button className="gf-btn gf-btn-ghost" onClick={() => persistRead(all.map((n) => n.id))} disabled={!unreadCount}>
            <CheckCheck size={16} /> Mark all read
          </button>
        }
      />

      <div className="gf-tabs" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f} className={`gf-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" text="You're all caught up." />
      ) : (
        groups.map(({ g, items }) => (
          <div key={g} style={{ marginBottom: 18 }}>
            <div className="gf-card-title">{g}</div>
            {items.map((n) => {
              const meta = TYPE_META[n.type];
              const Icon = meta.icon;
              const unread = !read.includes(n.id);
              return (
                <div
                  key={n.id}
                  className="gf-item-row clickable"
                  style={{ borderLeft: unread ? `3px solid ${meta.color}` : '3px solid transparent', cursor: 'pointer' }}
                  onClick={() => {
                    if (unread) persistRead([...read, n.id]);
                    navigate(n.type === 'parts' ? '/parts-approval' : `/orders/view/${n.orderId}`);
                  }}
                >
                  <div className="gf-row" style={{ gap: 14 }}>
                    <span style={{ color: meta.color }}><Icon size={22} /></span>
                    <div>
                      <b>{n.title}</b>
                      <small>{n.message}</small>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <Badge tone={meta.tone}>{meta.badge}</Badge>
                    <small style={{ display: 'block', marginTop: 4 }}>{timeAgo(n.ts)}</small>
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}
    </>
  );
}
