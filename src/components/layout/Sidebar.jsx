import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { LogOut } from 'lucide-react';
import { ORDER_NAV, PERMISSION_NAV } from './navConfig';
import useSession from '../../hooks/useSession';
import { logout } from '../../store/authSlice';
import { useCustomAlert } from '../../context/AlertContext';
import { DEFAULT_APP_LOGO, DEFAULT_APP_NAME } from '../../firebase/loginBranding';

export default function Sidebar() {
  const session = useSession();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showConfirm } = useCustomAlert();

  const isAdmin = session?.role === 'admin';
  const allowed = session?.allowedScreens || [];
  const items = PERMISSION_NAV.filter((item) => isAdmin || allowed.includes(item.screen));
  const top = items.filter((i) => i.screen === 'Dashboard');
  const rest = items.filter((i) => i.screen !== 'Dashboard');

  const handleLogout = () =>
    showConfirm({
      title: 'Logout',
      message: 'Are you sure you want to logout?',
      confirmText: 'Logout',
      cancelText: 'Cancel',
      onConfirm: async () => {
        await dispatch(logout());
        navigate('/login', { replace: true });
      },
    });

  const renderLink = (item) => (
    <NavLink key={item.to} to={item.to} end={item.to === '/employees'}>
      <item.icon size={19} />
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <aside className="gf-sidebar">
      <div className="gf-brand">
        <div className="gf-brand-logo">
          <img src={DEFAULT_APP_LOGO} alt={DEFAULT_APP_NAME} />
        </div>
        <div>
          <div className="gf-brand-name">{DEFAULT_APP_NAME}</div>
          <div className="gf-brand-sub">Workshop Management</div>
        </div>
      </div>

      <nav className="gf-nav">
        {top.map(renderLink)}

        <div className="gf-nav-label">Orders</div>
        {ORDER_NAV.map(renderLink)}

        {rest.length ? <div className="gf-nav-label">Workshop</div> : null}
        {rest.map(renderLink)}

        {!items.length ? (
          <p className="gf-muted" style={{ padding: '8px 12px' }}>
            No sidebar screens assigned. Contact your admin.
          </p>
        ) : null}
      </nav>

      <button type="button" className="gf-btn gf-btn-danger gf-logout" onClick={handleLogout}>
        <LogOut size={17} /> Logout
      </button>
    </aside>
  );
}
