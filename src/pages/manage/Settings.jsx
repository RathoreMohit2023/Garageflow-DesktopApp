import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Bell, Building2, CreditCard, FileText, HelpCircle, LifeBuoy, Lock, Mail, PenLine,
  Save, ShieldCheck, Trash2, UserCog, UserX, Wallet, Wrench,
} from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Field from '../../components/ui/Field';
import Modal from '../../components/ui/Modal';
import GarageModal from '../../components/layout/GarageModal';
import useSession from '../../hooks/useSession';
import LocalStore from '../../firebase/localStore';
import { changeOwnPassword } from '../../firebase/authService';
import { useCustomAlert } from '../../context/AlertContext';
import { logout } from '../../store/authSlice';
import { clearRememberedCredentials } from '../../utils/rememberMe';

const PREF_KEY = 'appPreferences';
const DEFAULT_PREFS = {
  emailAlerts: true,
  paymentReminders: true,
  partsApprovalAlerts: true,
  signatureRequired: true,
  autoSaveDrafts: false,
};

const INFO = {
  helpCenter: {
    title: 'Help Center',
    body: [
      ['Orders', 'Create a repair order on desktop, add labour or parts, then collect the customer signature on the mobile app.'],
      ['Parts', 'Add vendor bills in Parts Inventory. Parts used on job cards reduce available stock automatically.'],
      ['Billing', 'Move an order to Payment Due, record advance payments and generate the invoice PDF from Order Details.'],
    ],
  },
  contactSupport: {
    title: 'Contact Support',
    body: [['Need help?', 'Please contact your GarageFlow administrator or service provider for assistance.']],
  },
  privacyPolicy: {
    title: 'Privacy Policy',
    body: [
      ['Your data', 'Workshop data is stored securely in your GarageFlow cloud account and is only accessible to your workshop users.'],
      ['Credentials', 'Remembered logins are encrypted on this computer using the operating system keychain.'],
    ],
  },
  termsOfService: {
    title: 'Terms of Service',
    body: [['Usage', 'GarageFlow is provided for managing workshop operations. You are responsible for the accuracy of the data you enter.']],
  },
};

function Row({ icon: Icon, // eslint-disable-line no-unused-vars
  title, subtitle, onClick, end, danger }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className="gf-set-row" onClick={onClick} style={danger ? { borderColor: 'rgba(239,68,68,.4)' } : undefined}>
      <span className="ico" style={danger ? { background: 'rgba(239,68,68,.15)', color: '#F87171' } : undefined}><Icon size={18} /></span>
      <span>
        <b style={danger ? { color: '#FCA5A5' } : undefined}>{title}</b>
        {subtitle ? <span className="sub">{subtitle}</span> : null}
      </span>
      {end ? <span className="end">{end}</span> : null}
    </Tag>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <label className="gf-switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i />
    </label>
  );
}

export default function Settings() {
  const session = useSession();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { showSuccess, showError, showWarning, showConfirm, showInfo } = useCustomAlert();
  const isAdmin = session.role === 'admin';
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [garageOpen, setGarageOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [info, setInfo] = useState(null);
  const [appInfo, setAppInfo] = useState({ version: '' });

  useEffect(() => {
    LocalStore.getItem(PREF_KEY).then((raw) => {
      try {
        setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw || '{}') });
      } catch {
        setPrefs(DEFAULT_PREFS);
      }
    });
    window.garageflow?.appInfo?.().then?.((i) => i && setAppInfo(i)).catch?.(() => {});
  }, []);

  const setPref = (key) => (value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    LocalStore.setItem(PREF_KEY, JSON.stringify(next));
  };

  const closePw = () => {
    setPwOpen(false);
    setPw({ current: '', next: '', confirm: '' });
  };

  const submitPw = async () => {
    if (!pw.current || !pw.next || !pw.confirm) return showWarning('Missing Fields', 'Please fill in all password fields.');
    if (pw.next.length < 6) return showWarning('Weak Password', 'New password must be at least 6 characters.');
    if (pw.next !== pw.confirm) return showWarning('Mismatch', 'New password and confirmation do not match.');
    if (pw.next === pw.current) return showWarning('Same Password', 'New password must be different from the current one.');
    setPwBusy(true);
    try {
      await changeOwnPassword(pw.current, pw.next);
      closePw();
      showSuccess('Password Updated', 'Your password was changed successfully.');
    } catch (err) {
      showError('Change Failed', err?.message || 'Unable to change the password.');
    } finally {
      setPwBusy(false);
    }
  };

  const clearCache = () =>
    showConfirm({
      title: 'Clear Local Cache',
      message: 'This removes remembered logins and local preferences from this computer. Workshop data in the cloud is not affected.',
      confirmText: 'Clear',
      onConfirm: async () => {
        await clearRememberedCredentials();
        await LocalStore.multiRemove([PREF_KEY, 'readNotifications']);
        setPrefs(DEFAULT_PREFS);
        showSuccess('Cache Cleared', 'Local data removed from this computer.');
      },
    });

  const signOut = () =>
    showConfirm({
      title: 'Sign Out',
      message: 'Do you want to sign out of GarageFlow?',
      confirmText: 'Sign Out',
      onConfirm: async () => {
        await dispatch(logout());
        navigate('/login', { replace: true });
      },
    });

  const infoContent = info ? INFO[info] : null;

  return (
    <>
      <PageHead title="Settings" subtitle="Account, notifications, workshop preferences and support." />

      <div style={{ maxWidth: 820 }}>
        <section className="gf-set-section">
          <div className="gf-card-title">Account</div>
          <Row icon={UserCog} title="Edit Profile" subtitle="Update name, phone, and profile photo" onClick={() => navigate('/profile')} />
          <Row icon={Lock} title="Change Password" subtitle="Update your login credentials" onClick={() => setPwOpen(true)} />
          {isAdmin ? (
            <Row icon={Building2} title="Garage Details" subtitle="Business info, GST, logo, and bank details" onClick={() => setGarageOpen(true)} />
          ) : null}
        </section>

        <section className="gf-set-section">
          <div className="gf-card-title">Notifications</div>
          <Row icon={Mail} title="Email Alerts" subtitle="Order and payment updates by email" end={<Toggle checked={prefs.emailAlerts} onChange={setPref('emailAlerts')} />} />
          <Row icon={Wallet} title="Payment Reminders" subtitle="Notify when invoices are due" end={<Toggle checked={prefs.paymentReminders} onChange={setPref('paymentReminders')} />} />
          <Row icon={Bell} title="Parts Approval Alerts" subtitle="Get notified for pending part requests" end={<Toggle checked={prefs.partsApprovalAlerts} onChange={setPref('partsApprovalAlerts')} />} />
        </section>

        <section className="gf-set-section">
          <div className="gf-card-title">Workshop</div>
          <Row icon={PenLine} title="Customer Signature Required" subtitle="Signature is collected on the mobile app" end={<Toggle checked={prefs.signatureRequired} onChange={setPref('signatureRequired')} />} />
          <Row icon={Save} title="Auto-save Drafts" subtitle="Save repair orders while editing" end={<Toggle checked={prefs.autoSaveDrafts} onChange={setPref('autoSaveDrafts')} />} />
          <Row icon={Wrench} title="Job Card Template" subtitle="Default layout for repair job cards" onClick={() => showInfo('Job Card Template', 'The default GarageFlow job card layout is in use.')} />
          <Row icon={CreditCard} title="Invoice Settings" subtitle="Tax, footer notes, and print format" onClick={() => showInfo('Invoice Settings', 'Invoices use your garage details and GST from Garage Details.')} />
        </section>

        <section className="gf-set-section">
          <div className="gf-card-title">App</div>
          {session.permissions?.employeeDetails?.read ? (
            <Row icon={ShieldCheck} title="User and Permission" subtitle="Manage users and Create/Read/Update/Delete access" onClick={() => navigate('/employees')} />
          ) : null}
          <Row icon={Trash2} title="Clear Local Cache" subtitle="Remove remembered logins and local preferences" onClick={clearCache} />
        </section>

        <section className="gf-set-section">
          <div className="gf-card-title">Support</div>
          <Row icon={HelpCircle} title="Help Center" subtitle="Guides for orders, parts, and billing" onClick={() => setInfo('helpCenter')} />
          <Row icon={LifeBuoy} title="Contact Support" onClick={() => setInfo('contactSupport')} />
          <Row icon={FileText} title="Privacy Policy" onClick={() => setInfo('privacyPolicy')} />
          <Row icon={FileText} title="Terms of Service" onClick={() => setInfo('termsOfService')} />
        </section>

        <section className="gf-set-section">
          <div className="gf-card-title">Account Actions</div>
          <Row icon={UserX} title="Sign Out" subtitle="Sign out of GarageFlow on this computer" onClick={signOut} />
          <Row
            icon={Trash2}
            danger
            title="Deactivate Account"
            subtitle="Managed by your GarageFlow administrator"
            onClick={() => showInfo('Deactivate Account', 'To deactivate this account please contact your GarageFlow administrator.')}
          />
        </section>

        <div className="gf-card" style={{ textAlign: 'center' }}>
          <b style={{ fontSize: 18 }}>GarageFlow</b>
          <div className="gf-muted">Version {appInfo.version || '1.0.0'}</div>
          <div className="gf-muted">Smart • Fast • Reliable</div>
        </div>
      </div>

      {isAdmin ? <GarageModal open={garageOpen} onClose={() => setGarageOpen(false)} /> : null}

      <Modal
        open={pwOpen}
        onClose={closePw}
        title="Change Password"
        subtitle="Enter your current password and choose a new secure password."
        footer={
          <>
            <button className="gf-btn gf-btn-ghost" onClick={closePw}>Cancel</button>
            <button className="gf-btn gf-btn-primary" onClick={submitPw} disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update Password'}</button>
          </>
        }
      >
        <div className="gf-stack">
          <Field label="Current Password" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          <Field label="New Password" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          <Field label="Confirm New Password" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
        </div>
      </Modal>

      <Modal open={Boolean(infoContent)} onClose={() => setInfo(null)} title={infoContent?.title || ''}>
        {infoContent?.body.map(([h, t]) => (
          <div key={h} style={{ marginBottom: 14 }}>
            <b>{h}</b>
            <p className="gf-muted" style={{ margin: '4px 0 0' }}>{t}</p>
          </div>
        ))}
      </Modal>
    </>
  );
}
