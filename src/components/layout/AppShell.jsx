import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppShell() {
  return (
    <div className="gf-shell">
      <Sidebar />
      <div className="gf-main">
        <Topbar />
        <main className="gf-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
