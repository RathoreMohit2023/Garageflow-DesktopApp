import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Camera, Mail, MapPin, Pencil, Phone, Save, User } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Field from '../../components/ui/Field';
import useSession from '../../hooks/useSession';
import AppStorage from '../../firebase/AppStorage';
import LocalStore from '../../firebase/localStore';
import { setUser } from '../../store/authSlice';
import { useCustomAlert } from '../../context/AlertContext';
import { fileToDataUrl, parseJson } from '../../data/orders';

const ROLE_LABELS = {
  admin: 'Administrator',
  advisor: 'Advisor',
  accountant: 'Accountant',
  partsincharge: 'Parts Incharge',
  workshopmanager: 'Workshop Manager',
  employee: 'Employee',
};

const toProfile = (user = {}) => ({
  name: user.name || user.fullname || (String(user.username || '').includes('@') ? '' : user.username) || '',
  email: user.email || '',
  phone: user.phone || user.contact || '',
  address: user.address || '',
  profileImage:
    user.profileImage || user.profilePhoto || (user.documentType?.startsWith?.('image/') ? user.document : '') || '',
});

export default function Profile() {
  const session = useSession();
  const dispatch = useDispatch();
  const { showSuccess, showError, showWarning } = useCustomAlert();
  const [profile, setProfile] = useState(toProfile(session.user));
  const [edit, setEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!edit) setProfile(toProfile(session.user));
  }, [session.user, edit]);

  const roleLabel =
    ROLE_LABELS[session.role === 'admin' ? 'admin' : session.user?.role || session.user?.designation] || 'Employee';
  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }));

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setProfile((p) => ({ ...p, profileImage: '' }));
      const img = await fileToDataUrl(file, 256, 0.8);
      setProfile((p) => ({ ...p, profileImage: img }));
    } catch {
      showError('Upload Failed', 'Unable to read this image.');
    }
  };

  const save = async () => {
    if (!profile.name.trim()) {
      showWarning('Name Required', 'Please enter your name.');
      return;
    }
    setSaving(true);
    try {
      const changes = {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
        profileImage: profile.profileImage,
      };
      if (session.role === 'admin') {
        const current = parseJson(await LocalStore.getItem('adminData'), session.user) || session.user;
        const updated = { ...current, ...changes };
        await LocalStore.setItem('adminData', JSON.stringify(updated));
        await AppStorage.setItem(`admin_${current.email}`, JSON.stringify(updated));
      } else {
        const current = parseJson(await LocalStore.getItem('employeeData'), session.user) || session.user;
        const updated = { ...current, ...changes, fullname: changes.name, contact: changes.phone };
        await LocalStore.setItem('employeeData', JSON.stringify(updated));
        await AppStorage.updateJson(
          `employees_${session.adminEmail}`,
          (list) =>
            (Array.isArray(list) ? list : []).map((emp) =>
              emp.email?.toLowerCase() === String(current.email || '').toLowerCase()
                ? { ...emp, ...changes, fullname: changes.name, contact: changes.phone }
                : emp
            ),
          []
        );
      }
      dispatch(setUser({ ...changes, fullname: changes.name, contact: changes.phone }));
      setEdit(false);
      showSuccess('Profile Updated', 'Your profile details were saved.');
    } catch (err) {
      console.error(err);
      showError('Save Failed', 'Unable to save profile details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead
        back
        title="My Profile"
        actions={
          edit ? (
            <>
              <button className="gf-btn gf-btn-ghost" onClick={() => { setEdit(false); setProfile(toProfile(session.user)); }}>Cancel</button>
              <button className="gf-btn gf-btn-teal" onClick={save} disabled={saving}>
                <Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </>
          ) : (
            <button className="gf-btn gf-btn-primary" onClick={() => setEdit(true)}>
              <Pencil size={16} /> Edit Profile
            </button>
          )
        }
      />

      <div className="gf-card" style={{ maxWidth: 760 }}>
        <div className="gf-row" style={{ gap: 18, marginBottom: 22 }}>
          <button
            type="button"
            className="gf-avatar"
            style={{ width: 84, height: 84, fontSize: 28, position: 'relative', cursor: edit ? 'pointer' : 'default' }}
            onClick={() => edit && fileRef.current?.click()}
          >
            {profile.profileImage ? (
              <img src={profile.profileImage} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              (profile.name || 'U').slice(0, 1).toUpperCase()
            )}
            {edit ? <Camera size={16} style={{ position: 'absolute', right: 0, bottom: 0, background: '#0F172A', borderRadius: 8, padding: 3 }} /> : null}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
          <div>
            <h2 style={{ margin: 0 }}>{profile.name || 'User'}</h2>
            <span className="gf-muted">{roleLabel}</span>
          </div>
        </div>

        <div className="gf-grid gf-grid-2">
          <Field icon={User} label="Full Name" value={profile.name} onChange={set('name')} disabled={!edit} />
          <Field icon={Mail} label="Email" value={profile.email} disabled help="Your login ID cannot be changed here" />
          <Field icon={Phone} label="Contact Number" value={profile.phone} onChange={set('phone')} disabled={!edit} />
          <Field icon={MapPin} label="Address" value={profile.address} onChange={set('address')} disabled={!edit} />
        </div>
      </div>
    </>
  );
}
