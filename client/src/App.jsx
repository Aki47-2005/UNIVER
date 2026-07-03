import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/common.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import PurchaseRequests from './pages/PurchaseRequests.jsx';
import NewPurchaseRequest from './pages/NewPurchaseRequest.jsx';
import PurchaseRequestDetail from './pages/PurchaseRequestDetail.jsx';
import Approvals from './pages/Approvals.jsx';
import Vendors from './pages/Vendors.jsx';
import Reports from './pages/Reports.jsx';
import Audit from './pages/Audit.jsx';
import Users from './pages/Users.jsx';
import ChainConfig from './pages/ChainConfig.jsx';
import Profile from './pages/Profile.jsx';

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

const R = {
  PO: 'PROCUREMENT_OFFICER',
  ED: 'EXECUTIVE_DIRECTOR',
  CFO: 'CHIEF_FINANCE_OFFICER',
  MD: 'MANAGING_DIRECTOR',
  ADMIN: 'SYSTEM_ADMIN',
  AUDIT: 'FINANCE_AUDIT',
};

export default function App() {
  const { user, loading } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user && !loading ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/requests" element={<Protected roles={[R.PO, R.ADMIN, R.AUDIT]}><PurchaseRequests /></Protected>} />
      <Route path="/requests/new" element={<Protected roles={[R.PO]}><NewPurchaseRequest /></Protected>} />
      <Route path="/requests/:id" element={<Protected><PurchaseRequestDetail /></Protected>} />
      <Route path="/approvals" element={<Protected roles={[R.ED, R.CFO, R.MD]}><Approvals /></Protected>} />
      <Route path="/vendors" element={<Protected roles={[R.PO, R.ADMIN, R.AUDIT]}><Vendors /></Protected>} />
      <Route path="/reports" element={<Protected roles={[R.AUDIT, R.ADMIN, R.MD, R.CFO, R.ED]}><Reports /></Protected>} />
      <Route path="/audit" element={<Protected roles={[R.AUDIT, R.ADMIN]}><Audit /></Protected>} />
      <Route path="/users" element={<Protected roles={[R.ADMIN]}><Users /></Protected>} />
      <Route path="/chain" element={<Protected roles={[R.ADMIN]}><ChainConfig /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
