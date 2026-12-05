import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { useDispatch } from 'react-redux';
import Modal from '../ui/Modal';
import Field from '../ui/Field';
import AppStorage from '../../firebase/AppStorage';
import { db } from '../../firebase/config';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { setGarage } from '../../store/authSlice';
import { useCustomAlert } from '../../context/AlertContext';
import { fileToDataUrl, parseJson } from '../../data/orders';
import useSession from '../../hooks/useSession';

export const emptyGarage = (garage = {}, admin = {}) => ({
  name: garage?.name || '',
  gstNo: garage?.gstNo || '',
  contact: admin?.phone || garage?.contact || '',
  email: admin?.email || garage?.email || '',
  address: garage?.address || '',
  logo: garage?.logo || '',
  bankname: garage?.bankname || '',
  accountHolderName: garage?.accountHolderName || '',
  accountNo: garage?.accountNo || '',
  ifscCode: garage?.ifscCode || '',
  upiID: garage?.upiID || '',
});

/** Garage / workshop details (admin only). Stored exactly like the mobile app. */
export default function GarageModal({ open, onClose }) {
  const session = useSession();
  const dispatch = useDispatch();
  const { showWarning, showError, showSuccess } = useCustomAlert();
  const [form, setForm] = useState(emptyGarage());
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const adminProfile =
        parseJson(await AppStorage.getItem(`admin_${session.adminEmail}`)) || session.user;
      setForm(emptyGarage(session.garage, adminProfile));
    })();
  }, [open, session]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      // small logo keeps the Firestore document light
      setForm((f) => ({ ...f, logo: '' }));
      const logo = await fileToDataUrl(file, 256, 0.85);
      setForm((f) => ({ ...f, logo }));
    } catch {
      showError('Upload Failed', 'Unable to read this image.');
    }
  };

  const save = async () => {
    if (!form.name.trim()) {
      showWarning('Garage Name Required', 'Please enter your garage name before saving.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim(),
        contact: form.contact.trim(),
      };
      await AppStorage.setItem(`garage_${session.adminEmail}`, JSON.stringify(payload));
      // keep tenants/{id}/garage/profile in sync (used for login branding)
      await setDoc(
        doc(db, 'tenants', session.tenantId, 'garage', 'profile'),
        { ...payload, updatedAt: serverTimestamp() },
        { merge: true }
      );
      dispatch(setGarage(payload));
      showSuccess('Saved', 'Garage details saved successfully.');
      onClose();
    } catch (error) {
      console.error(error);
      showError('Save Failed', 'Unable to save garage details right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Garage Details"
      subtitle="Keep your workshop information ready for invoices and job cards."
      footer={
        <>
          <button className="gf-btn gf-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="gf-btn gf-btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save Details'}
          </button>
        </>
      }
    >
      <div className="gf-row" style={{ marginBottom: 18 }}>
        <div className="gf-logo-preview">
          {form.logo ? <img src={form.logo} alt="logo" /> : <Camera size={28} color="#FBBF24" />}
        </div>
        <div>
          <b>Workshop Branding</b>
          <p className="gf-muted" style={{ margin: '4px 0 8px' }}>
            Add your garage logo for a polished business identity.
          </p>
          <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => fileRef.current?.click()}>
            Upload Logo
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickLogo} />
        </div>
      </div>

      <div className="gf-card-title">Business Information</div>
      <div className="gf-grid gf-grid-2">
        <Field label="Garage Name" value={form.name} onChange={set('name')} placeholder="Enter your garage name" />
        <Field label="GST Number" value={form.gstNo} onChange={set('gstNo')} placeholder="GST No." />
        <Field label="Contact Number" value={form.contact} onChange={set('contact')} placeholder="Phone" />
        <Field label="Email" value={form.email} onChange={set('email')} placeholder="Email" />
        <Field className="gf-span-2" as="textarea" label="Address" value={form.address} onChange={set('address')} placeholder="Workshop address" />
      </div>

      <div className="gf-card-title gf-mt">Bank Details</div>
      <div className="gf-grid gf-grid-2">
        <Field label="Bank Name" value={form.bankname} onChange={set('bankname')} />
        <Field label="Account Holder Name" value={form.accountHolderName} onChange={set('accountHolderName')} />
        <Field label="Account Number" value={form.accountNo} onChange={set('accountNo')} />
        <Field label="IFSC Code" value={form.ifscCode} onChange={set('ifscCode')} />
        <Field label="UPI ID" value={form.upiID} onChange={set('upiID')} />
      </div>
    </Modal>
  );
}
