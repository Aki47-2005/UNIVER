import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, ErrorBox, StatusBadge, ChainProgress } from '../components/common.jsx';
import { fmtMoney, fmtDate, STATUS_LABELS } from '../utils/constants.js';

export default function PurchaseRequests() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');

  const load = () => {
    const q = statusFilter ? `?status=${statusFilter}` : '';
    api.get(`/purchase-requests${q}`).then((r) => setRows(r.data.purchaseRequests)).catch(setError);
  };
  useEffect(load, [statusFilter]);

  if (error) return <ErrorBox error={error} />;
  if (!rows) return <Spinner />;

  return (
    <div>
      <div className="flex between items-center mb">
        <div className="flex gap items-center">
          <label style={{ margin: 0 }}>Filter:</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 220 }}>
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {user.role === 'PROCUREMENT_OFFICER' && <Link className="btn" to="/requests/new">+ New Request</Link>}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th><th>Vendor</th><th>Items</th><th className="right">Total</th>
                <th>Status</th><th>Progress</th><th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td><Link to={`/requests/${r._id}`}>{r.referenceNumber || <span className="muted">Draft</span>}</Link></td>
                  <td>{r.vendorName || r.vendor?.name}</td>
                  <td>{r.lineItems?.length}</td>
                  <td className="right">{fmtMoney(r.totalCost)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td><ChainProgress status={r.status} /></td>
                  <td className="muted">{fmtDate(r.updatedAt)}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="empty">No purchase requests found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
