import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  ChevronRight,
  ClipboardList,
  Clock,
  IndianRupee,
  Search,
  Timer,
  Wrench,
  XCircle,
} from 'lucide-react';
import useSession from '../../hooks/useSession';
import useKvJson from '../../hooks/useKvJson';
import SearchOrderModal from '../../components/orders/SearchOrderModal';
import { PageLoader } from '../../components/ui/Spinner';
import { ORDER_TABS, REPAIR_ORDERS_KEY, countByTab } from '../../data/orders';

const TAB_ICONS = {
  openOrders: [ClipboardList, '#5EEAD4'],
  WIP: [Timer, '#FBBF24'],
  Pending: [Clock, '#94A3B8'],
  PaymentDue: [IndianRupee, '#F87171'],
  CompleteOrders: [BadgeCheck, '#10B981'],
};

export default function Dashboard() {
  const navigate = useNavigate();
  const session = useSession();
  const { value: orders, loading } = useKvJson(REPAIR_ORDERS_KEY, []);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const user = session?.user || {};
  const displayName =
    user.fullname ||
    user.name ||
    (user.username && !String(user.username).includes('@') ? user.username : null) ||
    user.email?.split('@')[0] ||
    'there';

  if (loading) return <PageLoader text="Loading dashboard…" />;

  const allOrders = Array.isArray(orders) ? orders : [];
  const counts = countByTab(allOrders);
  const cancelledCount = allOrders.filter((o) => o.status === 'cancelled').length;

  return (
    <>
      <div className="gf-hero">
        <small>Workshop Dashboard</small>
        <h2>Hi, {displayName}</h2>
        <p>Create jobs, track progress, and manage payments in one place.</p>
      </div>

      <div className="gf-section-label" style={{ marginTop: 0 }}>Quick Create</div>
      <div className="gf-quick-grid">
        <button
          type="button"
          className="gf-action-card"
          style={{ '--action-accent': '#FBBF24' }}
          onClick={() => setSearchOpen(true)}
        >
          <span className="ico"><Search size={22} /></span>
          <span className="gf-action-copy">
            <b>Quick Search</b>
            <span>Find a customer, vehicle or job card history</span>
          </span>
          <ChevronRight className="gf-action-chevron" size={18} />
        </button>
        <button
          type="button"
          className="gf-action-card"
          style={{ '--action-accent': '#5EEAD4' }}
          onClick={() => setCreateOpen(true)}
        >
          <span className="ico"><ClipboardList size={22} /></span>
          <span className="gf-action-copy">
            <b>Create Repair Orders</b>
            <span>Start a new job card for walk-in or booked vehicles</span>
          </span>
          <ChevronRight className="gf-action-chevron" size={18} />
        </button>
        <button
          type="button"
          className="gf-action-card"
          style={{ '--action-accent': '#38BDF8' }}
          onClick={() => navigate('/parts-order/new')}
        >
          <span className="ico"><Wrench size={22} /></span>
          <span className="gf-action-copy">
            <b>Create Parts Orders</b>
            <span>Raise part requests linked to active repair work</span>
          </span>
          <ChevronRight className="gf-action-chevron" size={18} />
        </button>
      </div>

      <div className="gf-section-label">Order Pipeline</div>
      <div className="gf-grid gf-grid-3 gf-pipeline-grid">
        {ORDER_TABS.map((tab) => {
          const [Icon, color] = TAB_ICONS[tab.id];
          const n = counts[tab.id] || 0;
          return (
            <button
              key={tab.id}
              type="button"
              className="gf-stat-card"
              style={{ '--stat-accent': color }}
              onClick={() => navigate(`/orders/${tab.id}`)}
            >
              <div className="gf-stat-top">
                <span className="gf-stat-icon" style={{ color }}>
                  <Icon size={20} />
                </span>
                <span className="gf-stat-count">{n}</span>
              </div>
              <div className="gf-stat-body">
                <b>{tab.id === 'openOrders' ? 'Open Orders & Service' : tab.title}</b>
                <span>{n === 1 ? '1 job card' : `${n} job cards`}</span>
              </div>
              <ChevronRight className="gf-stat-chevron" size={16} />
            </button>
          );
        })}
        <button
          type="button"
          className="gf-stat-card"
          style={{ '--stat-accent': '#F87171' }}
          onClick={() => navigate('/orders/cancelled')}
        >
          <div className="gf-stat-top">
            <span className="gf-stat-icon" style={{ color: '#F87171' }}>
              <XCircle size={20} />
            </span>
            <span className="gf-stat-count">{cancelledCount}</span>
          </div>
          <div className="gf-stat-body">
            <b>Cancelled Jobs</b>
            <span>
              {cancelledCount === 1 ? '1 job card' : `${cancelledCount} job cards`}
            </span>
          </div>
          <ChevronRight className="gf-stat-chevron" size={16} />
        </button>
      </div>

      <SearchOrderModal open={createOpen} onClose={() => setCreateOpen(false)} mode="create" />
      <SearchOrderModal open={searchOpen} onClose={() => setSearchOpen(false)} mode="search" />
    </>
  );
}
