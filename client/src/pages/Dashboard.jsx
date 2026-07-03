import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, ErrorBox } from '../components/common.jsx';
import { fmtMoney, ROLE_LABELS } from '../utils/constants.js';

function Stat({ label, value, to }) {
  const body = (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  );
  return to ? <Link to={to} style={{ textDecoration: 'none' }}>{body}</Link> : body;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/dashboard').then((r) => setData(r.data)).catch(setError);
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;
  const s = data.summary;

  return (
    <div>
      <div className="card card-pad mb">
        <h3>Welcome, {user.fullName}</h3>
        <div className="muted">Role: {ROLE_LABELS[user.role]}. NAVISION centralizes vendor purchase capture, automated cost computation and the sequential ED → CFO → MD approval chain.</div>
      </div>

      <div className="grid grid-4">
        {user.role === 'PROCUREMENT_OFFICER' && (
          <>
            <Stat label="My Requests" value={s.myTotal} to="/requests" />
            <Stat label="Drafts" value={s.myDrafts} to="/requests" />
            <Stat label="In Approval" value={s.myPending} to="/requests" />
            <Stat label="Fully Approved" value={s.myApproved} to="/requests" />
            <Stat label="Rejected" value={s.myRejected} to="/requests" />
          </>
        )}
        {['EXECUTIVE_DIRECTOR', 'CHIEF_FINANCE_OFFICER', 'MANAGING_DIRECTOR'].includes(user.role) && (
          <Stat label="Awaiting My Approval" value={s.awaitingMe} to="/approvals" />
        )}
        {['SYSTEM_ADMIN', 'FINANCE_AUDIT'].includes(user.role) && (
          <>
            <Stat label="Total Requests" value={s.totalRequests} to="/requests" />
            <Stat label="Pending Approval" value={s.pending} to="/requests" />
            <Stat label="Fully Approved" value={s.fullyApproved} to="/requests" />
            <Stat label="Rejected" value={s.rejected} to="/requests" />
            <Stat label="Purchase Orders" value={s.purchaseOrders} />
            <Stat label="CBS Posting Failures" value={s.cbsFailed} />
            <Stat label="Approved Spend" value={fmtMoney(s.approvedSpend)} to="/reports" />
          </>
        )}
      </div>

      {user.role === 'PROCUREMENT_OFFICER' && (
        <div className="mt">
          <Link className="btn" to="/requests/new">+ Create Purchase Request</Link>
        </div>
      )}
    </div>
  );
}
