import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Pencil, Plus, Search, ShieldCheck, Trash2, Users } from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import EmptyState from '../../components/ui/EmptyState';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/Spinner';
import useKvJson from '../../hooks/useKvJson';
import useSession from '../../hooks/useSession';
import { useCustomAlert } from '../../context/AlertContext';
import { fileToDataUrl } from '../../data/orders';
import {
  CRUD_ACTIONS,
  SIDEBAR_PERMISSION_SCREENS,
  getEmployeeMatchKey,
  resolveEmployeePermissions,
  saveEmployeePermissions,
} from '../../utils/rolePermissions';
import { ROLE_OPTIONS } from './CreateEmployee';

const ROLE_LABELS = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]));
const FILTERS = [{ label: 'All', value: 'all' }, ...ROLE_OPTIONS];

const initials = (name = '') =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'U';

const matches = (a, key) =>
  getEmployeeMatchKey(a) === key || a.username === key || a.email === key || a.uid === key;

export default function Employees() {
  const navigate = useNavigate();
  const session = useSession();
  const { value, loading, update } = useKvJson(`employees_${session.adminEmail}`, []);
  const { showSuccess, showError, showConfirm } = useCustomAlert();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [permFor, setPermFor] = useState(null);
  const [perms, setPerms] = useState(null);
  const [savingPerm, setSavingPerm] = useState(false);

  const canUpdate = session.permissions?.employeeDetails?.update;
  const canDelete = session.permissions?.employeeDetails?.delete;
  const canCreate = session.permissions?.createEmployeeID?.create || session.role === 'admin';

  const employees = useMemo(() => (Array.isArray(value) ? value : []), [value]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((e) => {
      if (filter !== 'all' && e.role !== filter) return false;
      if (!q) return true;
      return [e.fullname, e.name, e.email, e.phone, e.designation, e.role].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }, [employees, query, filter]);

  const remove = (emp) =>
    showConfirm({
      title: 'Remove Employee',
      message: `Remove ${emp.fullname || emp.name} from this workshop? Their Firebase login can be disabled from the admin panel.`,
      confirmText: 'Remove',
      type: 'error',
      onConfirm: async () => {
        const key = getEmployeeMatchKey(emp);
        try {
          await update((list) => (Array.isArray(list) ? list : []).filter((e) => !matches(e, key)));
          showSuccess('Removed', 'Employee removed.');
        } catch {
          showError('Failed', 'Unable to remove the employee right now.');
        }
      },
    });

  const setPhoto = async (emp, file) => {
    if (!file) return;
    try {
      const photo = await fileToDataUrl(file, 256, 0.75);
      const key = getEmployeeMatchKey(emp);
      await update((list) =>
        (Array.isArray(list) ? list : []).map((e) => (matches(e, key) ? { ...e, profilePhoto: photo } : e))
      );
    } catch {
      showError('Upload Failed', 'Unable to update the profile photo.');
    }
  };

  const openPerms = (emp) => {
    setPermFor(emp);
    setPerms(JSON.parse(JSON.stringify(resolveEmployeePermissions(emp))));
  };

  const toggle = (screen, action) =>
    setPerms((p) => ({ ...p, [screen]: { ...p[screen], [action]: !p[screen]?.[action] } }));

  const savePerms = async () => {
    setSavingPerm(true);
    try {
      await saveEmployeePermissions(getEmployeeMatchKey(permFor), perms);
      showSuccess('Permissions Saved', `${permFor.fullname || permFor.name}'s access was updated.`);
      setPermFor(null);
    } catch (err) {
      showError('Save Failed', err?.message || 'Unable to save permissions.');
    } finally {
      setSavingPerm(false);
    }
  };

  if (loading) return <PageLoader text="Loading employees…" />;

  return (
    <>
      <PageHead
        title="User and Permission"
        subtitle="Manage users, roles, and Create / Read / Update / Delete access."
        actions={
          <>
            <div className="gf-search">
              <Search size={16} />
              <input placeholder="Search name, email, role…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {canCreate ? (
              <button className="gf-btn gf-btn-primary" onClick={() => navigate('/employees/new')}>
                <Plus size={16} /> Create Employee
              </button>
            ) : null}
          </>
        }
      />

      <div className="gf-tabs" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f.value} className={`gf-tab ${filter === f.value ? 'active' : ''}`} onClick={() => setFilter(f.value)}>
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No employees found" text="Try a different search term or role filter." />
      ) : (
        <div className="gf-grid gf-grid-3">
          {filtered.map((emp) => {
            const name = emp.fullname || emp.name || 'Employee';
            const photo = emp.profilePhoto || emp.photo;
            return (
              <div className="gf-card" key={getEmployeeMatchKey(emp)}>
                <div className="gf-row" style={{ gap: 14, marginBottom: 12 }}>
                  <label style={{ position: 'relative', cursor: canUpdate ? 'pointer' : 'default' }}>
                    {photo ? (
                      <img src={photo} alt="" className="gf-avatar" style={{ width: 56, height: 56, objectFit: 'cover' }} />
                    ) : (
                      <span className="gf-avatar" style={{ width: 56, height: 56 }}>{initials(name)}</span>
                    )}
                    {canUpdate ? (
                      <>
                        <Camera size={14} style={{ position: 'absolute', right: -2, bottom: -2, background: '#0F172A', borderRadius: 8, padding: 2 }} />
                        <input type="file" accept="image/*" hidden onChange={(e) => { setPhoto(emp, e.target.files?.[0]); e.target.value = ''; }} />
                      </>
                    ) : null}
                  </label>
                  <div style={{ minWidth: 0 }}>
                    <b>{name}</b>
                    <div className="gf-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{emp.email}</div>
                    <div className="gf-muted">{emp.phone}</div>
                  </div>
                </div>
                <div className="gf-row" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  <Badge tone="teal">{ROLE_LABELS[emp.role] || emp.role || 'Staff'}</Badge>
                  {emp.designation ? <Badge tone="amber">{emp.designation}</Badge> : null}
                </div>
                <div className="gf-row" style={{ gap: 8 }}>
                  {canUpdate ? (
                    <>
                      <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => openPerms(emp)}>
                        <ShieldCheck size={14} /> Permissions
                      </button>
                      <button className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => navigate('/employees/new', { state: { employee: emp } })}>
                        <Pencil size={14} /> Edit
                      </button>
                    </>
                  ) : null}
                  {canDelete ? (
                    <button className="gf-btn gf-btn-danger gf-btn-sm" onClick={() => remove(emp)}>
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(permFor)}
        size="lg"
        title="Access Permissions"
        subtitle={permFor ? `${permFor.fullname || permFor.name} • ${ROLE_LABELS[permFor.role] || permFor.role || ''}` : ''}
        onClose={() => setPermFor(null)}
        footer={
          <>
            <button className="gf-btn gf-btn-ghost" onClick={() => setPermFor(null)}>Cancel</button>
            <button className="gf-btn gf-btn-teal" onClick={savePerms} disabled={savingPerm}>
              {savingPerm ? 'Saving…' : 'Save Permissions'}
            </button>
          </>
        }
      >
        {perms ? (
          <table className="gf-table gf-perm-table">
            <thead>
              <tr>
                <th>Screen</th>
                {CRUD_ACTIONS.map((a) => <th key={a} style={{ textTransform: 'capitalize' }}>{a}</th>)}
              </tr>
            </thead>
            <tbody>
              {SIDEBAR_PERMISSION_SCREENS.map((s) => (
                <tr key={s.screen}>
                  <td><b>{s.label}</b></td>
                  {CRUD_ACTIONS.map((a) => (
                    <td key={a}>
                      <input
                        type="checkbox"
                        checked={Boolean(perms[s.screen]?.[a])}
                        onChange={() => toggle(s.screen, a)}
                        style={{ width: 18, height: 18, accentColor: '#FBBF24' }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Modal>
    </>
  );
}
