import { useMemo } from 'react';
import { ClipboardCheck } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import EmptyState from '../../components/ui/EmptyState';
import Badge from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import { useCustomAlert } from '../../context/AlertContext';
import { REPAIR_ORDERS_KEY } from '../../data/orders';

const PART_STATUS_OPTIONS = ['Reserved', 'Issued', 'In Progress'];
const ALLOWED_JOB_STATUSES = ['openOrders', 'WIP', 'pending'];

const normalizeParts = (parts = []) =>
  Array.isArray(parts)
    ? parts.map((p) => ({ ...p, approvalStatus: p?.approvalStatus || 'Reserved' }))
    : [];

export default function PartsApproval() {
  const { value, loading, update } = useKvJson(REPAIR_ORDERS_KEY, []);
  const { showError } = useCustomAlert();

  const orders = useMemo(
    () =>
      (Array.isArray(value) ? value : [])
        .map((o) => ({ ...o, parts: normalizeParts(o?.parts) }))
        .filter((o) => o.parts.length > 0 && ALLOWED_JOB_STATUSES.includes(o?.status || 'openOrders')),
    [value]
  );

  const totalParts = orders.reduce((s, o) => s + o.parts.length, 0);

  const setStatus = async (orderId, partId, nextStatus) => {
    try {
      await update((list) =>
        (Array.isArray(list) ? list : []).map((o) =>
          o.id !== orderId
            ? o
            : {
                ...o,
                parts: normalizeParts(o.parts).map((p) =>
                  p.id === partId ? { ...p, approvalStatus: nextStatus } : p
                ),
              }
        )
      );
    } catch (error) {
      console.error(error);
      showError('Update Failed', 'Unable to update the part status right now.');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <>
      <PageHead
        title="Parts Approval"
        subtitle="Review job card parts and update each item as Reserved, Issued or In Progress."
        actions={
          <>
            <Badge tone="teal">{orders.length} Jobs</Badge>
            <Badge tone="amber">{totalParts} Parts</Badge>
          </>
        }
      />

      {orders.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No parts approval data found"
          text="Create a job card with parts first, then the approval list will appear here."
        />
      ) : (
        <div className="gf-stack">
          {orders.map((order) => (
            <div className="gf-card" key={order.id}>
              <div className="gf-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <div>
                  <span className="gf-jobno">{order.jobCardNo || 'JC NO. N/A'}</span>
                  <div className="gf-muted">
                    {order.vehicle?.vehicleNo || 'N/A'} • {order.vehicle?.manufacturer} {order.vehicle?.model}
                  </div>
                </div>
                <Badge tone="teal">{order.parts.length} Parts</Badge>
              </div>
              {order.parts.map((part, i) => (
                <div key={part.id || i} className="gf-item-row">
                  <div>
                    <b>{part.name || part.partName || 'Unnamed Part'}</b>
                    <small>
                      Part No. {part.partNo || 'N/A'} • Used {Number(part.usedQuantity || 1)} {part.measurementType || 'Qty'}
                    </small>
                  </div>
                  <span className="gf-input-wrap" style={{ minWidth: 160 }}>
                    <select
                      className="gf-select"
                      value={part.approvalStatus}
                      onChange={(e) => setStatus(order.id, part.id, e.target.value)}
                    >
                      {PART_STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
