import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, FileText, Lock, Mail, MapPin, Paperclip, Phone, Save, User, X } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Field from '../../components/ui/Field';
import useSession from '../../hooks/useSession';
import AppStorage from '../../firebase/AppStorage';
import { registerEmployeeAuthAndProfile } from '../../firebase/authService';
import { useCustomAlert } from '../../context/AlertContext';
import { fileToDataUrl } from '../../data/orders';
import { getRoleDefaultPermissions, permissionsToAllowedScreens } from '../../utils/rolePermissions';

export const ROLE_OPTIONS = [
  { label: 'Advisor', value: 'advisor' },
  { label: 'Accountant', value: 'accountant' },
  { label: 'Parts Incharge', value: 'partsincharge' },
  { label: 'Workshop Manager', value: 'workshopmanager' },
];

const DOC_LIMIT = 250 * 1024; // keep the employees list well under the Firestore doc limit

const EMPTY = {
  fullname: '',
  role: '',
  designation: '',
  email: '',
  phone: '',
  aadhaar: '',
  address: '',
  password: '',
  document: '',
  documentName: '',
  documentType: '',
};

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => resolve(r.result);
    r.readAsDataURL(file);
  });

export default function CreateEmployee() {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useSession();
  const { showSuccess, showWarning, showError } = useCustomAlert();
  const editEmployee = location.state?.employee || null;
  const isEdit = Boolean(editEmployee);
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    ...EMPTY,
    ...(editEmployee || {}),
    fullname: editEmployee?.fullname || editEmployee?.name || '',
    password: '', // never prefilled / stored on desktop
  });
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const storageKey = `employees_${session.adminEmail}`;

  const pickDocument = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      let uri;
      if (file.type.startsWith('image/')) {
        uri = await fileToDataUrl(file, 1000, 0.7);
      } else if (file.type === 'application/pdf') {
        uri = await readAsDataUrl(file);
      } else {
        showWarning('Unsupported File', 'Please choose an image or a PDF.');
        return;
      }
      if (uri.length > DOC_LIMIT * 1.37) {
        showWarning('File Too Large', 'Please choose a smaller document (under ~250 KB).');
        return;
      }
      setForm((f) => ({ ...f, document: uri, documentName: file.name, documentType: file.type }));
    } catch {
      showError('Upload Failed', 'Unable to read the selected file.');
    }
  };

  const validate = () => {
    if (!form.fullname.trim()) return ['Missing Name', "Please enter the employee's full name."];
    if (!form.email.trim()) return ['Missing Email', "Please enter the employee's email address."];
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return ['Invalid Email', 'Please enter a valid email address.'];
    if (String(form.phone || '').replace(/\D/g, '').length < 10)
      return ['Invalid Contact', "Please enter the employee's 10 digit contact number."];
    if (!form.role) return ['Select Role', 'Please choose an employee role.'];
    if (!isEdit && form.password.trim().length < 6)
      return ['Weak Password', 'Password must be at least 6 characters.'];
    return null;
  };

  const save = async () => {
    const problem = validate();
    if (problem) {
      showWarning(problem[0], problem[1]);
      return;
    }
    setSaving(true);
    try {
      const email = form.email.trim().toLowerCase();
      const phone = String(form.phone || '').trim();
      // password is only needed to create the Firebase login - it is never saved to the employee record
      const { password, ...rest } = form;
      const payload = {
        ...rest,
        fullname: form.fullname.trim(),
        name: form.fullname.trim(),
        username: email,
        email,
        phone,
        contact: phone,
      };

      if (isEdit) {
        await AppStorage.updateJson(
          storageKey,
          (list) =>
            (Array.isArray(list) ? list : []).map((emp) => {
              const same =
                (editEmployee.uid && emp.uid === editEmployee.uid) ||
                (editEmployee.email && emp.email?.toLowerCase() === editEmployee.email.toLowerCase()) ||
                (editEmployee.username && emp.username === editEmployee.username);
              return same ? { ...emp, ...payload } : emp;
            }),
          []
        );
        showSuccess('Employee Updated', 'Employee details were updated successfully.', [
          { text: 'OK', style: 'primary', onPress: () => navigate('/employees') },
        ]);
        return;
      }

      const existing = JSON.parse((await AppStorage.getItem(storageKey)) || '[]');
      if ((Array.isArray(existing) ? existing : []).some((e) => e.email?.toLowerCase() === email)) {
        showWarning('Already Exists', 'An employee with this email already exists.');
        return;
      }

      const permissions = getRoleDefaultPermissions(payload.role);
      const allowedScreens = permissionsToAllowedScreens(permissions);
      const authUser = await registerEmployeeAuthAndProfile({
        email,
        password: password.trim(),
        name: payload.fullname,
        phone,
        address: payload.address || '',
        username: email,
        designation: payload.role,
        allowedScreens,
        permissions,
        adminEmail: session.adminEmail,
      });

      const newEmployee = {
        ...payload,
        uid: authUser.uid,
        createdBy: session.user?.username || session.adminEmail,
        adminEmail: session.adminEmail,
        permissions,
        allowedScreens,
      };
      await AppStorage.updateJson(
        storageKey,
        (list) => [...(Array.isArray(list) ? list : []), newEmployee],
        []
      );
      setForm({ ...EMPTY });
      showSuccess('Employee Created', 'New employee account created successfully.', [
        { text: 'View Employees', style: 'primary', onPress: () => navigate('/employees') },
        { text: 'Add Another', style: 'secondary' },
      ]);
    } catch (err) {
      console.error(err);
      showError('Save Failed', err?.message || 'Something went wrong while saving employee details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        back
        title={isEdit ? 'Edit Employee' : 'Create Employee'}
        subtitle={
          isEdit
            ? 'Update employee profile and role. Login credentials are managed by Firebase.'
            : 'Create a workshop employee account with role-based access.'
        }
        actions={
          <button className="gf-btn gf-btn-teal" onClick={save} disabled={saving}>
            <Save size={16} /> {saving ? 'Saving…' : isEdit ? 'Update Employee' : 'Create Employee'}
          </button>
        }
      />

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Personal Details</div>
        <div className="gf-grid gf-grid-3">
          <Field icon={User} label="Full Name *" value={form.fullname} onChange={set('fullname')} />
          <Field
            icon={Mail}
            label="Email (login ID) *"
            type="email"
            value={form.email}
            onChange={set('email')}
            disabled={isEdit}
            help="Employee signs in with this email"
          />
          <Field icon={Phone} label="Contact Number *" inputMode="tel" value={form.phone} onChange={set('phone')} />
          <Field label="Aadhaar / ID No." value={form.aadhaar} onChange={set('aadhaar')} />
          <Field label="Designation" value={form.designation} onChange={set('designation')} />
          {!isEdit ? (
            <Field
              icon={Lock}
              label="Password *"
              type={showPw ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              help="Minimum 6 characters"
            />
          ) : null}
          <Field className="gf-span-all" icon={MapPin} label="Address" value={form.address} onChange={set('address')} />
        </div>
        {!isEdit ? (
          <button type="button" className="gf-btn gf-btn-ghost gf-btn-sm" style={{ marginTop: 10 }} onClick={() => setShowPw((v) => !v)}>
            {showPw ? <EyeOff size={14} /> : <Eye size={14} />} {showPw ? 'Hide' : 'Show'} password
          </button>
        ) : null}
      </div>

      <div className="gf-card" style={{ marginBottom: 18 }}>
        <div className="gf-card-title">Role *</div>
        <div className="gf-chip-row">
          {ROLE_OPTIONS.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`gf-btn ${form.role === r.value ? 'gf-btn-primary' : 'gf-btn-ghost'}`}
              onClick={() => setForm((f) => ({ ...f, role: r.value }))}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gf-card">
        <div className="gf-card-title">Document (optional)</div>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={pickDocument} />
        {form.document ? (
          <div className="gf-item-row">
            <div>
              <b><FileText size={14} style={{ verticalAlign: -2 }} /> {form.documentName || 'Document'}</b>
              <small>{form.documentType}</small>
            </div>
            <button
              className="gf-icon-btn"
              onClick={() => setForm((f) => ({ ...f, document: '', documentName: '', documentType: '' }))}
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button className="gf-btn gf-btn-ghost" onClick={() => fileRef.current?.click()}>
            <Paperclip size={16} /> Attach image or PDF
          </button>
        )}
      </div>
    </>
  );
}
