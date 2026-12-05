import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Camera,
  Car,
  Check,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Modal from '../../components/ui/Modal';
import Field from '../../components/ui/Field';
import EmptyState from '../../components/ui/EmptyState';
import AppStorage from '../../firebase/AppStorage';
import useSession from '../../hooks/useSession';
import { useCustomAlert } from '../../context/AlertContext';
import {
  REPAIR_ORDERS_KEY,
  VENDOR_ORDERS_KEY,
  creatorNameOf,
  fileToDataUrl,
  getInventoryAvailableQty,
  labourTotalOf,
  money,
  parseJson,
} from '../../data/orders';

const MAX_IMAGES = 4;
const MAX_DOC_BYTES = 900 * 1024; // Firestore document limit is 1 MiB

export default function JobCard() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const session = useSession();
  const { showError, showSuccess, showWarning } = useCustomAlert();

  const order = state?.order || null;
  const isEditing = !!order;
  const jobDate = state?.jobDate;

  const [customer, setCustomer] = useState(state?.customerDetails || {});
  const [vehicle, setVehicle] = useState(state?.vehicleDetails || {});
  const [labours, setLabours] = useState([]);
  const [parts, setParts] = useState([]);
  const [images, setImages] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [signature, setSignature] = useState(null);
  const [saving, setSaving] = useState(false);

  const [savedLabours, setSavedLabours] = useState([]);
  const [inventory, setInventory] = useState([]);

  const [labourPick, setLabourPick] = useState(false);
  const [labourSearch, setLabourSearch] = useState('');
  const [labourForm, setLabourForm] = useState(null); // {id?, name, price, gst, saveToList}
  const [partsOpen, setPartsOpen] = useState(false);
  const [partSearch, setPartSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [custOpen, setCustOpen] = useState(false);
  const [vehOpen, setVehOpen] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!order) return;
    setCustomer(order.customer || {});
    setVehicle(order.vehicle || {});
    setLabours(order.labours || []);
    setParts(order.parts || []);
    setRemarks(order.remarks || '');
    setSignature(order.signature || null);
    setImages(order.vehicleImages || []);
  }, [order]);

  useEffect(() => {
    (async () => {
      setSavedLabours(parseJson(await AppStorage.getItem('savedLabours'), []) || []);
    })();
  }, []);

  const loadInventory = async () => {
    const raw = parseJson(await AppStorage.getItem(VENDOR_ORDERS_KEY), []);
    const list = Array.isArray(raw) ? raw : [];
    const flat = list.flatMap((vo) =>
      (vo?.parts || []).map((part) => ({
        ...part,
        orderId: vo.id,
        orderBillNo: vo.billNo,
        orderVendorName: vo.vendorName,
        inventoryKey: `${vo.id}-${part.id}`,
        availableQuantity: getInventoryAvailableQty(part),
      }))
    );
    setInventory(flat);
    return flat;
  };

  const usedFor = (inventoryKey) =>
    parts
      .filter((p) => p.inventoryKey === inventoryKey)
      .reduce((sum, p) => sum + Number(p.usedQuantity || 0), 0);

  // Stock already consumed by this order (when editing) is released back into the
  // calculation, so: final stock = current stock + previously used - used now.
  const previouslyUsed = (inventoryKey) =>
    (order?.parts || [])
      .filter((p) => p.inventoryKey === inventoryKey)
      .reduce((sum, p) => sum + Number(p.usedQuantity || 0), 0);

  const liveAvailable = (p) =>
    Math.max(
      getInventoryAvailableQty(p) + previouslyUsed(p.inventoryKey) - usedFor(p.inventoryKey),
      0
    );

  const total = useMemo(
    () => labourTotalOf(labours) + parts.reduce((s, p) => s + Number(p.price || 0), 0),
    [labours, parts]
  );

  if (!state?.order && !state?.customerDetails) {
    return <Navigate to="/orders/new" replace />;
  }

  /* ----------------------------- labour ----------------------------- */
  const filteredSaved = savedLabours.filter((l) =>
    l.name?.toLowerCase().includes(labourSearch.toLowerCase())
  );

  const addSavedLabour = (labour) => {
    setLabours((prev) => [...prev, { ...labour, id: Date.now().toString() }]);
    setLabourPick(false);
  };

  const saveLabourForm = async () => {
    const f = labourForm;
    if (!f.name.trim() || f.price === '' || f.gst === '') {
      showWarning('Missing Fields', 'Please fill name, price and GST.');
      return;
    }
    const item = { name: f.name.trim(), price: parseFloat(f.price), gst: parseFloat(f.gst) };
    if (Number.isNaN(item.price) || Number.isNaN(item.gst)) {
      showWarning('Invalid Values', 'Price and GST must be numbers.');
      return;
    }
    if (f.id) {
      setLabours((prev) => prev.map((l) => (l.id === f.id ? { ...l, ...item } : l)));
    } else {
      // create a new saved labour (same list as mobile) and add it to this job
      const saved = { id: Date.now().toString(), ...item };
      const updated = [...savedLabours, saved];
      setSavedLabours(updated);
      await AppStorage.setItem('savedLabours', JSON.stringify(updated));
      if (f.addToJob) setLabours((prev) => [...prev, { ...saved, id: `${saved.id}-j` }]);
    }
    setLabourForm(null);
  };

  /* ------------------------------ parts ------------------------------ */
  const openParts = async () => {
    const flat = await loadInventory();
    const next = {};
    flat.forEach((p) => {
      next[p.inventoryKey] = { checked: false, usedQuantity: liveAvailable(p) > 0 ? '1' : '' };
    });
    setDrafts(next);
    setPartSearch('');
    setPartsOpen(true);
  };

  const saveSelectedParts = () => {
    const chosen = inventory.filter((p) => drafts[p.inventoryKey]?.checked);
    if (!chosen.length) {
      showWarning('Select Parts', 'Please choose at least one part to continue.');
      return;
    }
    const bad = chosen.find((p) => {
      const q = Number(drafts[p.inventoryKey]?.usedQuantity || 0);
      return !q || Number.isNaN(q) || q <= 0 || q > liveAvailable(p);
    });
    if (bad) {
      showWarning(
        'Invalid Used Quantity',
        'Please enter a used quantity greater than 0 and within available stock.'
      );
      return;
    }
    const added = chosen.map((p) => {
      const q = Number(drafts[p.inventoryKey].usedQuantity);
      const unit = Number(p.sellingPrice || 0);
      const before = liveAvailable(p);
      return {
        id: `${p.inventoryKey}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        inventoryKey: p.inventoryKey,
        inventoryOrderId: p.orderId,
        inventoryPartId: p.id,
        name: p.partName,
        partNo: p.partNo,
        measurementType: p.measurementType || 'Qty',
        usedQuantity: q,
        availableBeforeUse: before,
        availableAfterUse: Math.max(before - q, 0),
        unitPrice: unit,
        price: unit * q,
      };
    });
    setParts((prev) => [...prev, ...added]);
    setPartsOpen(false);
    showSuccess('Parts Added', 'Selected parts were added to this job card.');
  };

  const filteredInventory = inventory.filter((p) => {
    const q = partSearch.trim().toLowerCase();
    if (!q) return true;
    return p.partName?.toLowerCase().includes(q) || p.partNo?.toLowerCase().includes(q);
  });

  /* ------------------------------ images ------------------------------ */
  const addImages = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    for (const file of files) {
      if (images.length >= MAX_IMAGES) {
        showWarning('Limit Reached', `You can attach up to ${MAX_IMAGES} images per job card.`);
        break;
      }
      try {
        // small thumbnails keep the shared repairOrders document within Firestore limits
        const uri = await fileToDataUrl(file, 480, 0.55);
        setImages((prev) => [...prev, { uri, fileName: file.name, type: 'image/jpeg' }]);
      } catch {
        showError('Upload Failed', 'Unable to read this image.');
      }
    }
  };

  /* ------------------------------ saving ------------------------------ */
  const applyInventoryUsage = async (previousParts = [], nextParts = []) => {
    const delta = {};
    previousParts.forEach((p) => {
      if (!p?.inventoryOrderId || !p?.inventoryPartId) return;
      const k = `${p.inventoryOrderId}-${p.inventoryPartId}`;
      delta[k] = (delta[k] || 0) + Number(p.usedQuantity || 0);
    });
    nextParts.forEach((p) => {
      if (!p?.inventoryOrderId || !p?.inventoryPartId) return;
      const k = `${p.inventoryOrderId}-${p.inventoryPartId}`;
      delta[k] = (delta[k] || 0) - Number(p.usedQuantity || 0);
    });
    if (!Object.keys(delta).length) return;
    await AppStorage.updateJson(
      VENDOR_ORDERS_KEY,
      (list) =>
        (Array.isArray(list) ? list : []).map((vo) => ({
          ...vo,
          parts: (vo.parts || []).map((part) => {
            const d = delta[`${vo.id}-${part.id}`] || 0;
            if (!d) return part;
            return {
              ...part,
              availableQuantity: Math.max(getInventoryAvailableQty(part) + d, 0),
            };
          }),
        })),
      []
    );
  };

  const save = async () => {
    if (labours.length === 0 && parts.length === 0) {
      showWarning(
        'Service Required',
        'Please add at least one labour service or part before creating the job card.'
      );
      return;
    }
    setSaving(true);
    try {
      let jobCardNo = order?.jobCardNo;
      if (!isEditing) {
        // atomic counter shared with the mobile app
        const next = await AppStorage.updateJson(
          'lastJobCardNumber',
          (current) => parseInt(current || 0, 10) + 1,
          0
        );
        jobCardNo = `JC NO. ${String(next).padStart(3, '0')}`;
      }

      const orderData = {
        id: order?.id || Date.now().toString(),
        jobCardNo,
        date: order?.date || jobDate,
        customer,
        vehicle,
        labours,
        parts,
        remarks,
        total,
        // Signature is captured on the mobile app only — preserve if already present
        signature: order?.signature || signature || null,
        vehicleImages: images,
        status: isEditing ? 'WIP' : 'openOrders',
        inventoryUsageApplied: true,
        createdBy: order?.createdBy || creatorNameOf(session),
      };

      await AppStorage.updateJson(
        REPAIR_ORDERS_KEY,
        (list) => {
          const current = Array.isArray(list) ? list : [];
          const next = isEditing
            ? current.map((o) => (o.id === order.id ? orderData : o))
            : [orderData, ...current];
          if (JSON.stringify(next).length > MAX_DOC_BYTES) {
            throw new Error('SIZE_LIMIT');
          }
          return next;
        },
        []
      );
      await applyInventoryUsage(order?.parts || [], parts);

      showSuccess(
        isEditing ? 'Job Card Updated' : 'Job Card Created',
        `Job card ${isEditing ? 'updated' : 'created'} successfully.\n${jobCardNo}`,
        [
          {
            text: 'OK',
            style: 'primary',
            onPress: () => navigate(`/orders/${isEditing ? 'WIP' : 'openOrders'}`, { replace: true }),
          },
        ]
      );
    } catch (error) {
      console.error('Error saving job card:', error);
      if (error?.message === 'SIZE_LIMIT') {
        showError(
          'Storage Limit Reached',
          'The repair order list is too large to save. Remove some vehicle images or archive old orders.'
        );
      } else {
        showError(
          isEditing ? 'Update Failed' : 'Create Failed',
          `Failed to ${isEditing ? 'update' : 'create'} job card. Please try again.`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        back
        title={isEditing ? 'Update Job Card' : 'Create Job Card'}
        subtitle={
          isEditing
            ? order.jobCardNo
            : 'Review details, add labour or parts, then create the job card. Customer signature is captured on mobile.'
        }
        actions={
          <button className="gf-btn gf-btn-teal" disabled={saving} onClick={save}>
            <Save size={16} />
            {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Job Card'}
          </button>
        }
      />

      <div className="gf-detail-layout">
        <div className="gf-stack">
          <div className="gf-grid gf-grid-2">
            <div className="gf-card">
              <div className="gf-row" style={{ justifyContent: 'space-between' }}>
                <div className="gf-card-title" style={{ margin: 0 }}>
                  <Car size={14} style={{ verticalAlign: -2 }} /> Vehicle
                </div>
                <button className="gf-icon-btn" onClick={() => setVehOpen(true)} title="Edit">
                  <Pencil size={15} />
                </button>
              </div>
              <dl className="gf-kv" style={{ marginTop: 12 }}>
                <dt>Vehicle No.</dt><dd>{vehicle.vehicleNo || '—'}</dd>
                <dt>Make / Model</dt><dd>{vehicle.manufacturer} {vehicle.model}</dd>
                <dt>Year / Color</dt><dd>{vehicle.year} {vehicle.color ? `• ${vehicle.color}` : ''}</dd>
                <dt>Fuel / KM</dt><dd>{vehicle.fuelType} • {vehicle.kmReading}</dd>
                <dt>Chassis</dt><dd>{vehicle.chassisNo || '—'}</dd>
              </dl>
            </div>
            <div className="gf-card">
              <div className="gf-row" style={{ justifyContent: 'space-between' }}>
                <div className="gf-card-title" style={{ margin: 0 }}>
                  <User size={14} style={{ verticalAlign: -2 }} /> Customer
                </div>
                <button className="gf-icon-btn" onClick={() => setCustOpen(true)} title="Edit">
                  <Pencil size={15} />
                </button>
              </div>
              <dl className="gf-kv" style={{ marginTop: 12 }}>
                <dt>Name</dt><dd>{customer.name || '—'}</dd>
                <dt>Mobile</dt><dd>{customer.mobile || '—'}</dd>
                <dt>Email</dt><dd>{customer.email || '—'}</dd>
                <dt>Address</dt><dd>{customer.address || '—'}</dd>
              </dl>
            </div>
          </div>

          <div className="gf-card">
            <div className="gf-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <div className="gf-card-title" style={{ margin: 0 }}>Labour / Services</div>
              <div className="gf-actions">
                <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => { setLabourSearch(''); setLabourPick(true); }}>
                  <Plus size={14} /> Select Labour
                </button>
              </div>
            </div>
            {labours.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title="No labour added"
                text="Add labour and/or parts — at least one is required to create the job card."
              />
            ) : (
              labours.map((l) => (
                <div key={l.id} className="gf-item-row">
                  <div>
                    <b>{l.name}</b>
                    <small>
                      {money(l.price)} + GST {l.gst || 0}% ={' '}
                      {money(Number(l.price) + (Number(l.price) * (l.gst || 0)) / 100)}
                    </small>
                  </div>
                  <div className="gf-row">
                    <button className="gf-icon-btn" onClick={() => setLabourForm({ ...l, price: String(l.price), gst: String(l.gst ?? '') })}>
                      <Pencil size={15} />
                    </button>
                    <button className="gf-icon-btn" onClick={() => setLabours((p) => p.filter((x) => x.id !== l.id))}>
                      <Trash2 size={15} color="#F87171" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="gf-card">
            <div className="gf-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <div className="gf-card-title" style={{ margin: 0 }}>Parts (from inventory)</div>
              <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={openParts}>
                <Plus size={14} /> Add Parts
              </button>
            </div>
            {parts.length === 0 ? (
              <p className="gf-muted" style={{ padding: '14px 0' }}>No parts added.</p>
            ) : (
              parts.map((p) => (
                <div key={p.id} className="gf-item-row">
                  <div>
                    <b>{p.name}</b>
                    <small>
                      Part No. {p.partNo || 'N/A'} • Used {p.usedQuantity} {p.measurementType} × {money(p.unitPrice)}
                    </small>
                  </div>
                  <div className="gf-row">
                    <b>{money(p.price)}</b>
                    <button className="gf-icon-btn" onClick={() => setParts((prev) => prev.filter((x) => x.id !== p.id))}>
                      <Trash2 size={15} color="#F87171" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="gf-stack">
          <div className="gf-total-bar">
            <span>Grand Total</span>
            <b>{money(total)}</b>
          </div>

          <div className="gf-card">
            <div className="gf-card-title">Remarks</div>
            <Field as="textarea" placeholder="Additional remarks…" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>

          <div className="gf-card">
            <div className="gf-row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <div className="gf-card-title" style={{ margin: 0 }}>Vehicle Images</div>
              <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => fileRef.current?.click()}>
                <Camera size={14} /> Add
              </button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addImages} />
            </div>
            {images.length === 0 ? (
              <p className="gf-muted">No images attached (max {MAX_IMAGES}).</p>
            ) : (
              <div className="gf-thumb-row">
                {images.map((img, i) => (
                  <div className="gf-thumb" key={i}>
                    <img src={img.uri} alt="" />
                    <button onClick={() => setImages((p) => p.filter((_, idx) => idx !== i))}>
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="gf-card">
            <div className="gf-card-title">Customer Signature</div>
            {signature ? (
              <>
                <img className="gf-sign-img" src={signature} alt="signature" />
                <p className="gf-muted" style={{ marginTop: 10 }}>
                  Captured on the mobile app. Signature cannot be changed from desktop.
                </p>
              </>
            ) : (
              <p className="gf-muted">
                Digital signature is captured on the GarageFlow mobile app. Create the job card here, then collect the signature on mobile.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* select saved labour */}
      <Modal
        open={labourPick}
        onClose={() => setLabourPick(false)}
        title="Select Labour"
        footer={
          <button
            className="gf-btn gf-btn-primary"
            onClick={() => {
              setLabourPick(false);
              setLabourForm({ name: '', price: '', gst: '', addToJob: true });
            }}
          >
            <Plus size={15} /> Create New Labour
          </button>
        }
      >
        <div className="gf-search" style={{ marginBottom: 12 }}>
          <Search size={16} />
          <input autoFocus placeholder="Search labour…" value={labourSearch} onChange={(e) => setLabourSearch(e.target.value)} />
        </div>
        {filteredSaved.length === 0 ? (
          <p className="gf-muted" style={{ textAlign: 'center', padding: 20 }}>
            No saved labour. Create a new one.
          </p>
        ) : (
          filteredSaved.map((l) => (
            <button key={l.id} className="gf-list-item" onClick={() => addSavedLabour(l)}>
              <b>{l.name}</b>
              <span className="gf-muted">{money(l.price)} + {l.gst}% GST</span>
            </button>
          ))
        )}
      </Modal>

      {/* create / edit labour */}
      <Modal
        open={!!labourForm}
        onClose={() => setLabourForm(null)}
        title={labourForm?.id ? 'Edit Labour' : 'Create Labour'}
        footer={
          <>
            <button className="gf-btn gf-btn-ghost" onClick={() => setLabourForm(null)}>Cancel</button>
            <button className="gf-btn gf-btn-primary" onClick={saveLabourForm}>
              <Check size={15} /> {labourForm?.id ? 'Update' : 'Save'}
            </button>
          </>
        }
      >
        {labourForm ? (
          <div className="gf-stack">
            <Field label="Labour Name" value={labourForm.name} onChange={(e) => setLabourForm((f) => ({ ...f, name: e.target.value }))} />
            <div className="gf-grid gf-grid-2">
              <Field label="Price (₹)" inputMode="decimal" value={labourForm.price} onChange={(e) => setLabourForm((f) => ({ ...f, price: e.target.value }))} />
              <Field label="GST (%)" inputMode="decimal" value={labourForm.gst} onChange={(e) => setLabourForm((f) => ({ ...f, gst: e.target.value }))} />
            </div>
          </div>
        ) : null}
      </Modal>

      {/* parts from inventory */}
      <Modal
        open={partsOpen}
        onClose={() => setPartsOpen(false)}
        size="lg"
        title="Select Parts From Inventory"
        footer={
          <>
            <button className="gf-btn gf-btn-ghost" onClick={() => setPartsOpen(false)}>Cancel</button>
            <button className="gf-btn gf-btn-primary" onClick={saveSelectedParts}>Save Selected Parts</button>
          </>
        }
      >
        <div className="gf-search" style={{ marginBottom: 12 }}>
          <Search size={16} />
          <input autoFocus placeholder="Search part name or number…" value={partSearch} onChange={(e) => setPartSearch(e.target.value)} />
        </div>
        {filteredInventory.length === 0 ? (
          <p className="gf-muted" style={{ textAlign: 'center', padding: 20 }}>
            No inventory parts found. Create a parts order first.
          </p>
        ) : (
          <table className="gf-table">
            <thead>
              <tr><th></th><th>Part</th><th>Vendor / Bill</th><th>Available</th><th>Price</th><th>Used Qty</th></tr>
            </thead>
            <tbody>
              {filteredInventory.map((p) => {
                const avail = liveAvailable(p);
                const d = drafts[p.inventoryKey] || {};
                return (
                  <tr key={p.inventoryKey} style={{ opacity: avail <= 0 ? 0.5 : 1 }}>
                    <td>
                      <input
                        type="checkbox"
                        className="gf-check"
                        disabled={avail <= 0}
                        checked={!!d.checked}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [p.inventoryKey]: { ...prev[p.inventoryKey], checked: e.target.checked } }))
                        }
                      />
                    </td>
                    <td><b>{p.partName}</b><div className="gf-muted">{p.partNo}</div></td>
                    <td>{p.orderVendorName}<div className="gf-muted">Bill {p.orderBillNo}</div></td>
                    <td>{avail} {p.measurementType}</td>
                    <td>{money(p.sellingPrice)}</td>
                    <td style={{ width: 110 }}>
                      <input
                        className="gf-input"
                        style={{ background: 'rgba(15,23,42,.65)', border: '1px solid var(--border-strong)', borderRadius: 8, padding: '7px 10px', width: 90 }}
                        inputMode="decimal"
                        disabled={avail <= 0}
                        value={d.usedQuantity ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [p.inventoryKey]: { ...prev[p.inventoryKey], usedQuantity: e.target.value } }))
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Modal>

      {/* edit customer */}
      <Modal open={custOpen} onClose={() => setCustOpen(false)} title="Edit Customer Details" footer={<button className="gf-btn gf-btn-primary" onClick={() => setCustOpen(false)}>Done</button>}>
        <div className="gf-stack">
          <Field label="Name" value={customer.name || ''} onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value.toUpperCase() }))} />
          <Field label="Mobile" value={customer.mobile || ''} onChange={(e) => setCustomer((c) => ({ ...c, mobile: e.target.value }))} />
          <Field label="Email" value={customer.email || ''} onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))} />
          <Field as="textarea" label="Address" value={customer.address || ''} onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))} />
        </div>
      </Modal>

      {/* edit vehicle */}
      <Modal open={vehOpen} onClose={() => setVehOpen(false)} title="Edit Vehicle Details" footer={<button className="gf-btn gf-btn-primary" onClick={() => setVehOpen(false)}>Done</button>}>
        <div className="gf-grid gf-grid-2">
          {[
            ['vehicleNo', 'Vehicle No.'],
            ['manufacturer', 'Manufacturer'],
            ['model', 'Model'],
            ['year', 'Year'],
            ['color', 'Color'],
            ['fuelType', 'Fuel Type'],
            ['kmReading', 'KM Reading'],
            ['chassisNo', 'Chassis No.'],
          ].map(([key, label]) => (
            <Field key={key} label={label} value={vehicle[key] || ''} onChange={(e) => setVehicle((v) => ({ ...v, [key]: e.target.value }))} />
          ))}
        </div>
      </Modal>

    </>
  );
}
