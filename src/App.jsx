import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { bootstrapSession } from './store/authSlice';
import AppShell from './components/layout/AppShell';
import { PERMISSION_NAV } from './components/layout/navConfig';
import Splash from './pages/auth/Splash';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import Dashboard from './pages/dashboard/Dashboard';
import OrdersList from './pages/orders/OrdersList';
import CreateRepairOrder from './pages/orders/CreateRepairOrder';
import JobCard from './pages/orders/JobCard';
import OrderDetails from './pages/orders/OrderDetails';
import PartsInventory from './pages/parts/PartsInventory';
import PartsOrderDetails from './pages/parts/PartsOrderDetails';
import CreatePartOrder from './pages/parts/CreatePartOrder';
import PartsApproval from './pages/parts/PartsApproval';
import Accounts from './pages/manage/Accounts';
import Reports from './pages/manage/Reports';
import CreateEmployee from './pages/manage/CreateEmployee';
import Employees from './pages/manage/Employees';
import Notifications from './pages/manage/Notifications';
import Settings from './pages/manage/Settings';
import Profile from './pages/manage/Profile';

/** First screen the user is allowed to see. */
export function homePath(session) {
  if (!session) return '/login';
  if (session.role === 'admin') return '/dashboard';
  const first = PERMISSION_NAV.find((n) => session.allowedScreens?.includes(n.screen));
  return first ? first.to : '/orders/openOrders';
}

function RequireAuth({ children }) {
  const status = useSelector((s) => s.auth.status);
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

/** Blocks a page when the role has no "read" permission for that screen. */
function RequireScreen({ screen, children }) {
  const session = useSelector((s) => s.auth.session);
  if (session?.role !== 'admin' && !session?.allowedScreens?.includes(screen)) {
    return <Navigate to={homePath(session)} replace />;
  }
  return children;
}

function GuestOnly({ children }) {
  const status = useSelector((s) => s.auth.status);
  const session = useSelector((s) => s.auth.session);
  if (status === 'loading') return <Splash />;
  if (status === 'authed') return <Navigate to={homePath(session)} replace />;
  return children;
}

export default function App() {
  const dispatch = useDispatch();
  const session = useSelector((s) => s.auth.session);

  useEffect(() => {
    dispatch(bootstrapSession());
  }, [dispatch]);

  const guard = (screen, element) => <RequireScreen screen={screen}>{element}</RequireScreen>;

  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />

      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/dashboard" element={guard('Dashboard', <Dashboard />)} />

        <Route path="/orders/new" element={<CreateRepairOrder />} />
        <Route path="/orders/job-card" element={<JobCard />} />
        <Route path="/orders/view/:id" element={<OrderDetails />} />
        <Route path="/orders/:tab" element={<OrdersList />} />

        <Route path="/parts-approval" element={guard('partsApproval', <PartsApproval />)} />
        <Route path="/parts-inventory" element={guard('partsInventary', <PartsInventory />)} />
        <Route path="/parts-inventory/:id" element={guard('partsInventary', <PartsOrderDetails />)} />
        <Route path="/parts-order/new" element={<CreatePartOrder />} />

        <Route path="/accounts" element={guard('Accounts', <Accounts />)} />
        <Route path="/reports" element={guard('Report_Genration', <Reports />)} />
        <Route path="/employees/new" element={guard('createEmployeeID', <CreateEmployee />)} />
        <Route path="/employees" element={guard('employeeDetails', <Employees />)} />
        <Route path="/notifications" element={guard('notification', <Notifications />)} />
        <Route path="/settings" element={guard('settings', <Settings />)} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<Navigate to={homePath(session)} replace />} />
    </Routes>
  );
}
