import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../utils/constants.js';

const NAV = [
  { to: '/', label: 'Dashboard', roles: '*' },
  { to: '/requests', label: 'Purchase Requests', roles: ['PROCUREMENT_OFFICER', 'SYSTEM_ADMIN', 'FINANCE_AUDIT'] },
  { to: '/requests/new', label: 'New Request', roles: ['PROCUREMENT_OFFICER'] },
  { to: '/approvals', label: 'Approval Queue', roles: ['EXECUTIVE_DIRECTOR', 'CHIEF_FINANCE_OFFICER', 'MANAGING_DIRECTOR'] },
  { to: '/vendors', label: 'Vendors', roles: ['PROCUREMENT_OFFICER', 'SYSTEM_ADMIN', 'FINANCE_AUDIT'] },
  { to: '/reports', label: 'Reports', roles: ['FINANCE_AUDIT', 'SYSTEM_ADMIN', 'MANAGING_DIRECTOR', 'CHIEF_FINANCE_OFFICER', 'EXECUTIVE_DIRECTOR'] },
  { to: '/audit', label: 'Audit Trail', roles: ['FINANCE_AUDIT', 'SYSTEM_ADMIN'] },
  { to: '/users', label: 'User Management', roles: ['SYSTEM_ADMIN'] },
  { to: '/chain', label: 'Approval Chain', roles: ['SYSTEM_ADMIN'] },
  { to: '/profile', label: 'Profile & MFA', roles: '*' },
];

const TITLES = {
  '/': 'Dashboard',
  '/requests': 'Purchase Requests',
  '/requests/new': 'New Purchase Request',
  '/approvals': 'Approval Queue',
  '/vendors': 'Vendor Master Records',
  '/reports': 'Procurement Reports',
  '/audit': 'Audit & Compliance Trail',
  '/users': 'User Management',
  '/chain': 'Approval Chain Configuration',
  '/profile': 'Profile & Security',
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const loc = useLocation();

  const visible = NAV.filter((n) => n.roles === '*' || n.roles.includes(user?.role));
  const title = TITLES[loc.pathname] || (loc.pathname.startsWith('/requests/') ? 'Purchase Request' : 'NAVISION');

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>NAVISION</h1>
          <span>Tropical Bank Ltd</span>
        </div>
        <nav>
          {visible.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="user-box">
          <div className="name">{user?.fullName}</div>
          <div className="role">{ROLE_LABELS[user?.role]}</div>
          <button className="btn btn-outline btn-sm logout-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <div className="main">
        <div className="topbar"><h2>{title}</h2></div>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}
