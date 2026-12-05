import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  Info,
  Pencil,
  Phone,
  Printer,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Modal from '../../components/ui/Modal';
import Field from '../../components/ui/Field';
import Badge from '../../components/ui/Badge';
import StatusBadge from '../../components/orders/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import useSession from '../../hooks/useSession';
import { useCustomAlert } from '../../context/AlertContext';
import AppStorage from '../../firebase/AppStorage';
import {
  REPAIR_ORDERS_KEY,
  advanceKey,
  canCreateInvoiceFromPending,
  formatDate,
  getPartApprovalStatus,
  money,
  orderStatus as statusOf,
  parseJson,
} from '../../data/orders';
import { loadGarageProfileForDocuments } from '../../utils/documents/garageProfile';
import {
  buildAdvanceSlipHtml,
  buildOrderDocumentHtml,
  getAvailableDocumentTypes,
} from '../../utils/documents/repairOrderDocument';
import {
  downloadDocumentPdf,
  openDocumentPdf,
} from '../../utils/documents/exportDocument';

const PART_TONE = { Issued: 'green', 'In Progress': 'red', Reserved: 'amber' };

const NEXT_STEP = {
  openOrders: { status: 'WIP', tab: 'WIP', label: 'Create Invoice' },
  WIP: { status: 'pending', tab: 'Pending', label: 'Create Invoice' },
  pending: { status: 'paymentDue', tab: 'PaymentDue', label: 'Create Invoice', message: 'Invoice created successfully.' },
  paymentDue: { status: 'completeOrders', tab: 'CompleteOrders', label: 'Payment Done', message: 'Payment completed successfully.' },
};

export default function OrderDetails() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const { showAlert, showConfirm, showError, showSuccess, showWarning } = useCustomAlert();

  const { value: orders, loading } = useKvJson(REPAIR_ORDERS_KEY, []);
  const order = useMemo(
    () => (Array.isArray(orders) ? orders.find((o) => String(o.id) === String(id)) : null),
    [orders, id]
  );

  const [advances, setAdvances] = useState([]);
  const [advModal, setAdvModal] = useState(false);
  const [advListModal, setAdvListModal] = useState(false);
  const [advInput, setAdvInput] = useState('');
  const [busy, setBusy] = useState(false);

  const jobNo = order?.jobCardNo;
  useEffect(() => {
    if (!jobNo) return undefined;
    // live: advance payments recorded on mobile appear here too
    return AppStorage.subscribe(advanceKey(jobNo), (raw) => {
      const parsed = parseJson(raw, []);
      setAdvances(Array.isArray(parsed) ? parsed : []);
    });
  }, [jobNo]);

  if (loading) return <PageLoader text="Loading order…" />;
  if (!order) {
    return (
      <EmptyState icon={FileText} title="Order not found">
        <button className="gf-btn gf-btn-primary" onClick={() => navigate('/orders/openOrders')}>
          Go to orders
        </button>
      </EmptyState>
    );
  }

  const customer = order.customer || {};
  const vehicle = order.vehicle || {};
  const labours = Array.isArray(order.labours) ? order.labours : [];
  const parts = Array.isArray(order.parts) ? order.parts : [];
  const status = statusOf(order);
  const total = Number(order.total || 0);
  const received = advances.reduce((s, p) => s + Number(p?.amount || 0), 0);
  const due = Math.max(total - received, 0);
  const step = NEXT_STEP[status];
  const canEdit = ['openOrders', 'WIP', 'pending'].includes(status);
  const title = state?.screenTitle || 'Order Details';

  /* ----------------------------- documents ----------------------------- */
  const docContext = async (type) => {
    const garage = await loadGarageProfileForDocuments(session?.user);
    const html = buildOrderDocumentHtml({ order, garage, advances, documentType: type });
    const fileName = `${type === 'invoice' ? 'Invoice' : 'Repair_Order'}_${order.jobCardNo}`;
    return { html, fileName };
  };

  const runDoc = async (mode, type) => {
    try {
      const { html, fileName } = await docContext(type);
      // Print opens the generated PDF in the system viewer (reliable on all OSes).
      if (mode === 'print' || mode === 'open') {
        const res = await openDocumentPdf(html, fileName);
        if (res?.ok && res.path) {
          /* opened in system PDF viewer */
        }
        return;
      }
      const res = await downloadDocumentPdf(html, fileName);
      if (res?.canceled) return;
      if (res?.ok && res.path) showSuccess('PDF Saved', `Saved to:\n${res.path}`);
    } catch (error) {
      console.error(error);
      showError(
        'Action Failed',
        error?.message || 'Unable to complete this action right now.'
      );
    }
  };

  const promptDoc = (mode) => {
    const available = getAvailableDocumentTypes(order);
    if (available.length === 1) return runDoc(mode, available[0]);
    showAlert({
      title: mode === 'print' ? 'Print Document' : 'Choose Document',
      message: 'Choose Repair Order or Invoice.',
      type: 'info',
      buttons: [
        { text: 'Repair Order', style: 'secondary', onPress: () => runDoc(mode, 'repair_order') },
        { text: 'Invoice', style: 'primary', onPress: () => runDoc(mode, 'invoice') },
      ],
    });
  };

  const copySummary = async () => {
    const text = [
      `GarageFlow ${status === 'paymentDue' || status === 'completeOrders' ? 'Invoice' : 'Repair Order'}`,
      `Job Card: ${order.jobCardNo}`,
      `Customer Name: ${customer.name || '—'}`,
      `Customer No: ${customer.mobile || '—'}`,
      `Vehicle No: ${vehicle.vehicleNo || '—'}`,
      `Total: ${money(total)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showSuccess('Copied', 'Order summary copied to clipboard. Paste it in WhatsApp, e-mail or SMS.');
    } catch {
      showError('Copy Failed', 'Unable to access the clipboard.');
    }
  };

  /* ------------------------------ advances ------------------------------ */
  const persistAdvances = (list) => AppStorage.setItem(advanceKey(order.jobCardNo), JSON.stringify(list));

  const slipHtml = async (list, slipIndex) => {
    const garage = await loadGarageProfileForDocuments(session?.user);
    return {
      html: buildAdvanceSlipHtml({ order, garage, advances: list, slipIndex }),
      fileName: `Advance_Slip_${order.jobCardNo}_${(slipIndex ?? list.length - 1) + 1}`,
    };
  };

  const slipAction = async (action, list, slipIndex) => {
    try {
      const { html, fileName } = await slipHtml(list, slipIndex);
      if (action === 'print' || action === 'open') {
        await openDocumentPdf(html, fileName);
        return;
      }
      const res = await downloadDocumentPdf(html, fileName);
      if (res?.canceled) return;
      if (res?.ok && res.path) showSuccess('PDF Saved', `Saved to:\n${res.path}`);
    } catch (error) {
      console.error(error);
      showError('Action Failed', error?.message || 'Unable to complete this action.');
    }
  };

  const offerSlip = (list, index) =>
    showAlert({
      title: 'Advance Slip Ready',
      message: 'Print or save this slip for the client.',
      type: 'success',
      buttons: [
        { text: 'Print', style: 'secondary', onPress: () => slipAction('print', list, index) },
        { text: 'Open PDF', style: 'secondary', onPress: () => slipAction('open', list, index) },
        { text: 'Save PDF', style: 'primary', onPress: () => slipAction('save', list, index) },
      ],
    });

  const addAdvance = async () => {
    const amt = parseFloat(String(advInput).replace(/,/g, '').trim());
    if (Number.isNaN(amt) || amt <= 0) {
      showWarning('Invalid Amount', 'Please enter a valid advance amount.');
      return;
    }
    const payment = {
      id: `${Date.now()}`,
      customer: customer.name || '',
      customerMobile: customer.mobile || '',
      vehicle: vehicle.vehicleNo || '',
      vehicleName: [vehicle.manufacturer, vehicle.model].filter(Boolean).join(' '),
      amount: amt,
      date: new Date().toISOString(),
    };
    // read-modify-write so mobile + desktop advances never overwrite each other
    try {
      const updated = await AppStorage.updateJson(
        advanceKey(order.jobCardNo),
        (list) => [...(Array.isArray(list) ? list : []), payment],
        []
      );
      setAdvances(updated);
      setAdvInput('');
      setAdvModal(false);
      showSuccess('Advance Saved', `Advance of ${money(amt)} recorded successfully.`, [
        { text: 'Done', style: 'secondary' },
        { text: 'Slip Actions', style: 'primary', onPress: () => offerSlip(updated, updated.length - 1) },
      ]);
    } catch (error) {
      console.error(error);
      showError('Save Failed', 'Unable to save advance payment right now.');
    }
  };

  const deleteAdvance = (index) =>
    showConfirm({
      title: 'Remove Advance Payment',
      message: 'Are you sure you want to delete this advance payment?',
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          const updated = advances.filter((_, i) => i !== index);
          await persistAdvances(updated);
          setAdvances(updated);
          showSuccess('Removed', 'Advance payment deleted.');
        } catch {
          showError('Delete Failed', 'Unable to delete this advance payment.');
        }
      },
    });

  /* ------------------------------ status ------------------------------ */
  const setStatus = async (patch) => {
    await AppStorage.updateJson(
      REPAIR_ORDERS_KEY,
      (list) => (Array.isArray(list) ? list : []).map((o) => (o.id === order.id ? { ...o, ...patch } : o)),
      []
    );
  };

  const advance = async () => {
    if (!step) return;
    try {
      if (status === 'pending' && !canCreateInvoiceFromPending(parts)) {
        showWarning(
          'Parts Approval Pending',
          'Invoice can be created only after all added parts are marked as Issued.'
        );
        return;
      }
      const go = async () => {
        setBusy(true);
        try {
          await setStatus({ status: step.status });
          if (step.message) {
            showSuccess('Success', step.message, [
              { text: 'OK', style: 'primary', onPress: () => navigate(`/orders/${step.tab}`) },
            ]);
          } else {
            navigate(`/orders/${step.tab}`);
          }
        } finally {
          setBusy(false);
        }
      };
      if (status === 'pending') {
        showConfirm({
          title: 'Create Invoice',
          message: 'Are you sure you want to create invoice for this job card?',
          confirmText: 'Create',
          onConfirm: go,
        });
      } else {
        await go();
      }
    } catch (error) {
      console.error(error);
      showError('Update Failed', 'Failed to update job card status.');
    }
  };

  const cancelOrder = () =>
    showConfirm({
      title: 'Cancel Job Card',
      message: 'Are you sure you want to cancel this Job Card?',
      confirmText: 'Yes, Cancel',
      cancelText: 'Keep',
      onConfirm: async () => {
        try {
          await setStatus({ status: 'cancelled', cancelled: true, cancelledDate: new Date().toISOString() });
          showSuccess('Job Card Cancelled', 'Job card cancelled successfully.', [
            { text: 'OK', style: 'primary', onPress: () => navigate('/orders/cancelled') },
          ]);
        } catch {
          showError('Error', 'Failed to cancel Job Card.');
        }
      },
    });

  return (
    <>
      <PageHead
        back
        title={order.jobCardNo}
        subtitle={`${title} • ${formatDate(order.date)}`}
        actions={
          <>
            <StatusBadge status={status} />
            <button className="gf-btn gf-btn-ghost" onClick={() => promptDoc('print')}>
              <Printer size={16} /> Print
            </button>
            <button className="gf-btn gf-btn-ghost" onClick={() => promptDoc('save')}>
              <FileDown size={16} /> Save PDF
            </button>
            <button className="gf-btn gf-btn-ghost" onClick={() => promptDoc('open')}>
              <FileText size={16} /> Open PDF
            </button>
            <button className="gf-btn gf-btn-ghost" onClick={copySummary}>
              <Copy size={16} /> Copy Summary
            </button>
          </>
        }
      />

      <div className="gf-detail-layout">
        <div className="gf-stack">
          <div className="gf-card">
            <div className="gf-card-title">Customer & Vehicle</div>
            <div className="gf-grid gf-grid-2">
              <dl className="gf-kv">
                <dt>Customer</dt><dd>{customer.name || '—'}</dd>
                <dt>Mobile</dt>
                <dd>
                  {customer.mobile ? (
                    <a href={`tel:${customer.mobile}`}>
                      <Phone size={13} style={{ verticalAlign: -2 }} /> {customer.mobile}
                    </a>
                  ) : '—'}
                </dd>
                <dt>Email</dt><dd>{customer.email || '—'}</dd>
                <dt>Address</dt><dd>{customer.address || '—'}</dd>
              </dl>
              <dl className="gf-kv">
                <dt>Vehicle No.</dt><dd>{vehicle.vehicleNo || '—'}</dd>
                <dt>Make / Model</dt><dd>{vehicle.manufacturer || '—'} {vehicle.model}</dd>
                <dt>Year</dt><dd>{vehicle.year || '—'}</dd>
                <dt>Fuel / KM</dt><dd>{vehicle.fuelType || '—'} • {vehicle.kmReading || '—'}</dd>
              </dl>
            </div>
            <div className="gf-divider" style={{ margin: '14px 0' }} />
            <div className="gf-card-title">Remarks</div>
            <p className="gf-muted">{order.remarks || 'No additional remarks'}</p>
          </div>

          <div className="gf-card">
            <div className="gf-card-title">Labour Details</div>
            {labours.length ? (
              labours.map((l, i) => (
                <div key={l.id || i} className="gf-item-row">
                  <b>{l.name}</b>
                  <span className="gf-muted">
                    {money(Number(l.price) + (Number(l.price) * (l.gst || 0)) / 100)}
                  </span>
                </div>
              ))
            ) : (
              <p className="gf-muted">No Labour Details Available</p>
            )}
          </div>

          <div className="gf-card">
            <div className="gf-card-title">Parts Details</div>
            {parts.length ? (
              parts.map((p, i) => (
                <div key={p.id || i} className="gf-item-row">
                  <div>
                    <b>{p.name}</b>
                    <small>
                      Part No. {p.partNo || 'N/A'} • {p.usedQuantity || 1} {p.measurementType || 'Qty'}
                    </small>
                  </div>
                  <div className="gf-row">
                    <span className="gf-muted">{money(p.price)}</span>
                    <Badge tone={PART_TONE[getPartApprovalStatus(p)] || 'amber'}>{getPartApprovalStatus(p)}</Badge>
                  </div>
                </div>
              ))
            ) : (
              <p className="gf-muted">No Parts Added</p>
            )}
          </div>

          {order.vehicleImages?.length ? (
            <div className="gf-card">
              <div className="gf-card-title">Vehicle Images</div>
              <div className="gf-thumb-row">
                {order.vehicleImages.map((img, i) =>
                  img?.uri && /^(data:|https?:)/.test(img.uri) ? (
                    <div className="gf-thumb" key={i}><img src={img.uri} alt="" /></div>
                  ) : null
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="gf-stack">
          <div className="gf-card">
            <div className="gf-card-title">Payment Summary</div>
            <div className="gf-stack" style={{ gap: 10 }}>
              <div className="gf-pay gf-pay-total">
                <small>Payment</small>
                <strong>{money(total)}</strong>
              </div>
              <div className="gf-pay gf-pay-recv">
                <small>
                  Received Payment
                  <button className="gf-icon-btn" style={{ width: 26, height: 26, background: 'rgba(255,255,255,.2)', border: 0 }} onClick={() => setAdvListModal(true)}>
                    <Info size={14} />
                  </button>
                </small>
                <strong>{money(received)}</strong>
              </div>
              <div className="gf-pay gf-pay-due">
                <small>Due</small>
                <strong>{money(due)}</strong>
              </div>
            </div>
          </div>

          <div className="gf-card">
            <div className="gf-card-title">Actions</div>
            <div className="gf-stack" style={{ gap: 10 }}>
              {step ? (
                <button className="gf-btn gf-btn-teal gf-btn-block" onClick={advance} disabled={busy}>
                  <FilePlus2 size={16} /> {step.label}
                </button>
              ) : (
                <button className="gf-btn gf-btn-ghost gf-btn-block" disabled>
                  {status === 'completeOrders' ? 'Completed' : 'No further action'}
                </button>
              )}
              {canEdit ? (
                <button className="gf-btn gf-btn-ghost gf-btn-block" onClick={() => navigate('/orders/job-card', { state: { order } })}>
                  <Pencil size={16} /> Edit Order
                </button>
              ) : null}
              <button className="gf-btn gf-btn-ghost gf-btn-block" onClick={() => setAdvModal(true)}>
                <Wallet size={16} /> Advance Payment
              </button>
              {canEdit ? (
                <button className="gf-btn gf-btn-danger gf-btn-block" onClick={cancelOrder}>
                  <XCircle size={16} /> Cancel Job Card
                </button>
              ) : null}
            </div>
          </div>

          {order.signature ? (
            <div className="gf-card">
              <div className="gf-card-title">Customer Signature</div>
              <img className="gf-sign-img" src={order.signature} alt="signature" />
            </div>
          ) : null}

          <div className="gf-card">
            <div className="gf-row gf-muted"><Calendar size={14} /> Created by {order.createdBy || 'Unknown'}</div>
          </div>
        </div>
      </div>

      {/* add advance */}
      <Modal
        open={advModal}
        onClose={() => setAdvModal(false)}
        title="Advance Payment"
        footer={
          <>
            <button className="gf-btn gf-btn-ghost" onClick={() => setAdvModal(false)}>Cancel</button>
            <button className="gf-btn gf-btn-primary" onClick={addAdvance}>Save Advance</button>
          </>
        }
      >
        <div className="gf-card" style={{ marginBottom: 14 }}>
          <div className="gf-card-title">Client Details</div>
          <div>Name: {customer.name || '—'}</div>
          <div>Contact: {customer.mobile || '—'}</div>
          <div>Vehicle: {vehicle.vehicleNo || '—'}</div>
        </div>
        <Field
          label="Advance Amount (₹)"
          autoFocus
          inputMode="decimal"
          value={advInput}
          onChange={(e) => setAdvInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addAdvance()}
        />
      </Modal>

      {/* advance list */}
      <Modal open={advListModal} onClose={() => setAdvListModal(false)} title="Received Payments" subtitle={`Total received ${money(received)}`}>
        {advances.length === 0 ? (
          <p className="gf-muted" style={{ textAlign: 'center', padding: 20 }}>No advance payments yet.</p>
        ) : (
          advances.map((p, i) => (
            <div key={p.id || i} className="gf-list-item">
              <div>
                <b>{money(p.amount)}</b>
                <div className="gf-muted">{formatDate(p.date)}</div>
              </div>
              <div className="gf-row">
                <button className="gf-icon-btn" title="Print slip" onClick={() => slipAction('print', advances, i)}><Printer size={15} /></button>
                <button className="gf-icon-btn" title="Save slip PDF" onClick={() => slipAction('save', advances, i)}><FileDown size={15} /></button>
                <button className="gf-icon-btn" title="Delete" onClick={() => deleteAdvance(i)}><Trash2 size={15} color="#F87171" /></button>
              </div>
            </div>
          ))
        )}
      </Modal>
    </>
  );
}
