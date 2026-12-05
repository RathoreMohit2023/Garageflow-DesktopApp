import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store } from 'lucide-react';
import useSession from '../../hooks/useSession';
import GarageModal from './GarageModal';
import { useCustomAlert } from '../../context/AlertContext';
import { DEFAULT_APP_NAME } from '../../firebase/loginBranding';

const ROLE_LABELS = {
  admin: 'Admin',
  advisor: 'Advisor',
  accountant: 'Accountant',
  partsincharge: 'Parts Incharge',
  workshopmanager: 'Workshop Manager',
  employee: 'Employee',
};

export default function Topbar() {
  const session = useSession();
  const navigate = useNavigate();
  const { showInfo } = useCustomAlert();
  const [garageOpen, setGarageOpen] = useState(false);

  const user = session?.user || {};
  const garage = session?.garage;
  const displayName =
    user.fullname ||
    user.name ||
    (user.username && !String(user.username).includes('@') ? user.username : null) ||
    user.email ||
    'Guest';
  const roleKey = String(user.role || '').toLowerCase().replace(/\s+/g, '');
  const roleLabel = ROLE_LABELS[roleKey] || user.role || 'Guest';
  const isAdmin = session?.role === 'admin';
  const photo = user.profileImage && /^(data:|https?:)/.test(user.profileImage) ? user.profileImage : '';

  return (
    <>
      <header className="gf-topbar">
        <button
          type="button"
          className="gf-topbar-garage"
          onClick={() =>
            isAdmin
              ? setGarageOpen(true)
              : showInfo('Access Denied', 'Only admin can access garage details.')
          }
        >
          <div className="gf-avatar" style={{ background: 'rgba(251,191,36,.15)', color: '#FBBF24' }}>
            {garage?.logo && /^(data:|https?:)/.test(garage.logo) ? (
              <img src={garage.logo} alt="" />
            ) : (
              <Store size={20} />
            )}
          </div>
          <div>
            <strong>{garage?.name || (isAdmin ? 'Add Garage Name' : DEFAULT_APP_NAME)}</strong>
            <span>{DEFAULT_APP_NAME} • Workshop</span>
          </div>
        </button>

        <div className="gf-topbar-right">
          <button type="button" className="gf-user-chip" onClick={() => navigate('/profile')}>
            <span className="gf-avatar">
              {photo ? <img src={photo} alt="" /> : String(displayName).slice(0, 1).toUpperCase()}
            </span>
            <span style={{ textAlign: 'left' }}>
              <b>{displayName}</b>
              <small>{roleLabel}</small>
            </span>
          </button>
        </div>
      </header>

      <GarageModal open={garageOpen} onClose={() => setGarageOpen(false)} />
    </>
  );
}
