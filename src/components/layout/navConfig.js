import {
  Bell,
  BadgeCheck,
  Banknote,
  Clock,
  ClipboardCheck,
  ClipboardList,
  FileBarChart,
  IdCard,
  IndianRupee,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Timer,
  Warehouse,
  XCircle,
} from 'lucide-react';

// Sidebar screens that are controlled by role permissions (same keys as mobile).
export const PERMISSION_NAV = [
  { screen: 'Dashboard', label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { screen: 'partsApproval', label: 'Parts Approval', to: '/parts-approval', icon: ClipboardCheck },
  { screen: 'partsInventary', label: 'Parts Inventory', to: '/parts-inventory', icon: Warehouse },
  { screen: 'Accounts', label: 'Accounts', to: '/accounts', icon: Banknote },
  { screen: 'Report_Genration', label: 'Report Generation', to: '/reports', icon: FileBarChart },
  { screen: 'createEmployeeID', label: 'Create Employee', to: '/employees/new', icon: IdCard },
  { screen: 'employeeDetails', label: 'User and Permission', to: '/employees', icon: ShieldCheck },
  { screen: 'notification', label: 'Notification', to: '/notifications', icon: Bell },
  { screen: 'settings', label: 'Settings', to: '/settings', icon: Settings },
];

// Order pipeline links (visible to every signed-in user, like the mobile app).
export const ORDER_NAV = [
  { label: 'Open Orders', to: '/orders/openOrders', icon: ClipboardList },
  { label: 'Work In Progress', to: '/orders/WIP', icon: Timer },
  { label: 'Pending', to: '/orders/Pending', icon: Clock },
  { label: 'Payment Due', to: '/orders/PaymentDue', icon: IndianRupee },
  { label: 'Complete Orders', to: '/orders/CompleteOrders', icon: BadgeCheck },
  { label: 'Cancelled Jobs', to: '/orders/cancelled', icon: XCircle },
];

export const routeForScreen = (screen) =>
  PERMISSION_NAV.find((n) => n.screen === screen)?.to;
