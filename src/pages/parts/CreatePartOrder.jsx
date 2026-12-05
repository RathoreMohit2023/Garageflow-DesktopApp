import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Save, Trash2 } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Field from '../../components/ui/Field';
import AppStorage from '../../firebase/AppStorage';
import { useCustomAlert } from '../../context/AlertContext';
import { VENDOR_ORDERS_KEY, money } from '../../data/orders';

const MEASURES = ['Qty', 'Litre', 'Kg', 'Meter', 'Set', 'Pair', 'Box'];

const initialVendor = {
  vendorName: '',
  contactNumber: '',
  email: '',
  address: '',
  gstNumber: '',
  billNo: '',
};

const initialPart = {
  partName: '',
  partNo: '',
  quantity: '',
  measurementType: 'Qty',
  priceWithoutGst: '',
  purchasePrice: '',
  sellingPrice: '',
};

export default function CreatePartOrder() {
  const navigate = useNavigate();
  const { showSuccess, showWarning, showError } = useCustomAlert();
  const [vendor, setVendor] = useState(initialVendor);
  const [partForm, setPartForm] = useState(initialPart);
  const [parts, setParts] = useState([]);
  const [billDate, setBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const purchaseTotal = useMemo(() => parts.reduce((s, p) => s + Number(p.purchaseTotal || 0), 0), [parts]);
  const sellingTotal = useMemo(() => parts.reduce((s, p) => s + Number(p.sellingTotal || 0), 0), [parts]);

  const setV = (key) => (e) => setVendor((v) => ({ ...v, [key]: e.target.value }));
  const setP = (key) => (e) => setPartForm((f) => ({ ...f, [key]: e.target.value }));

  const addPart = () => {
    const f = partForm;
    if (
      !f.partName.trim() || !f.partNo.trim() || !String(f.quantity).trim() ||
      !String(f.priceWithoutGst).trim() || !String(f.purchasePrice).trim() || !String(f.sellingPrice).trim()
    ) {
      showWarning('Incomplete Part Details', 'Please fill all part fields before adding.');
      return;
    }
    const qty = Number(f.quantity);
    const base = Number(f.priceWithoutGst);
    const purchase = Number(f.purchasePrice);
    const selling = Number(f.sellingPrice);
    if ([qty, base, purchase, selling].some(Number.isNaN) || qty <= 0) {
      showWarning('Invalid Part Values', 'Please enter a valid quantity and valid numeric prices.');
      return;
    }
    setParts((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        partName: f.partName.trim(),
        partNo: f.partNo.trim().toUpperCase(),
        quantity: qty,
        measurementType: f.measurementType,
        priceWithoutGst: base,
        purchasePrice: purchase,
        sellingPrice: selling,
        baseTotal: base * qty,
        purchaseTotal: purchase * qty,
        sellingTotal: selling * qty,
      },
    ]);
    setPartForm(initialPart);
  };

  const save = async () => {
    if (!vendor.vendorName.trim() || !vendor.contactNumber.trim() || !vendor.billNo.trim()) {
      showWarning('Vendor Details Required', 'Please complete the main vendor and bill details.');
      return;
    }
    if (!parts.length) {
      showWarning('Add Parts First', 'Please add at least one part to continue.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        id: Date.now().toString(),
        ...vendor,
        billDate: new Date(billDate).toISOString(),
        parts,
        purchaseTotal,
        sellingTotal,
        createdAt: new Date().toISOString(),
      };
      await AppStorage.updateJson(
        VENDOR_ORDERS_KEY,
        (list) => [payload, ...(Array.isArray(list) ? list : [])],
        []
      );
      showSuccess('Vendor Order Saved', 'Parts order created successfully.', [
        { text: 'OK', style: 'primary', onPress: () => navigate('/parts-inventory') },
      ]);
    } catch (error) {
      console.error(error);
      showError('Save Failed', 'Unable to save vendor order right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        back
        title="Create Parts Order"
        subtitle="Record a vendor bill and add parts to your inventory."
        actions={
          <button className="gf-btn gf-btn-teal" onClick={save} disabled={saving}>
            <Save size={16} /> {saving ? 'Saving…' : 'Save Parts Order'}
          </button>
        }
      />

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Vendor & Bill Details</div>
        <div className="gf-grid gf-grid-3">
          <Field label="Vendor Name *" value={vendor.vendorName} onChange={setV('vendorName')} />
          <Field label="Contact Number *" inputMode="tel" value={vendor.contactNumber} onChange={setV('contactNumber')} />
          <Field label="Email" type="email" value={vendor.email} onChange={setV('email')} />
          <Field label="GST Number" value={vendor.gstNumber} onChange={setV('gstNumber')} />
          <Field label="Bill No. *" value={vendor.billNo} onChange={setV('billNo')} />
          <Field label="Bill Date" type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
          <Field className="gf-span-all" label="Address" value={vendor.address} onChange={setV('address')} />
        </div>
      </div>

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Add Part</div>
        <div className="gf-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
          <Field label="Part Name" value={partForm.partName} onChange={setP('partName')} />
          <Field label="Part No." value={partForm.partNo} onChange={setP('partNo')} />
          <Field label="Quantity" inputMode="decimal" value={partForm.quantity} onChange={setP('quantity')} />
          <Field as="select" label="Measurement" value={partForm.measurementType} onChange={setP('measurementType')}>
            {MEASURES.map((m) => <option key={m}>{m}</option>)}
          </Field>
          <Field label="Price (w/o GST)" inputMode="decimal" value={partForm.priceWithoutGst} onChange={setP('priceWithoutGst')} />
          <Field label="Purchase Price" inputMode="decimal" value={partForm.purchasePrice} onChange={setP('purchasePrice')} />
          <Field label="Selling Price" inputMode="decimal" value={partForm.sellingPrice} onChange={setP('sellingPrice')} />
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button className="gf-btn gf-btn-primary gf-btn-block" style={{ padding: '12px 16px' }} onClick={addPart}>
              <Plus size={16} /> Add Part
            </button>
          </div>
        </div>
      </div>

      <div className="gf-table-wrap">
        <table className="gf-table">
          <thead>
            <tr>
              <th>Part</th><th>Part No.</th><th>Qty</th>
              <th className="gf-right">Purchase</th><th className="gf-right">Selling</th><th></th>
            </tr>
          </thead>
          <tbody>
            {parts.length === 0 ? (
              <tr><td colSpan={6} className="gf-muted" style={{ textAlign: 'center', padding: 28 }}>No parts added yet.</td></tr>
            ) : (
              parts.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.partName}</b></td>
                  <td>{p.partNo}</td>
                  <td>{p.quantity} {p.measurementType}</td>
                  <td className="gf-right">{money(p.purchaseTotal)}</td>
                  <td className="gf-right">{money(p.sellingTotal)}</td>
                  <td className="gf-right">
                    <button className="gf-icon-btn" onClick={() => setParts((prev) => prev.filter((x) => x.id !== p.id))}>
                      <Trash2 size={15} color="#F87171" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {parts.length ? (
            <tfoot>
              <tr>
                <td colSpan={3} style={{ padding: '14px 16px', fontWeight: 800 }}>Totals</td>
                <td className="gf-right" style={{ padding: '14px 16px' }}><b>{money(purchaseTotal)}</b></td>
                <td className="gf-right" style={{ padding: '14px 16px' }}><b>{money(sellingTotal)}</b></td>
                <td />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </>
  );
}
