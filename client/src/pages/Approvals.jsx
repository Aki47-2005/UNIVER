import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, ErrorBox, StatusBadge } from '../components/common.jsx';
import { fmtMoney, fmtDate } from '../utils/constants.js';

export default function Approvals() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/purchase-requests?scope=queue').then((r) => setRows(r.data.purchaseRequests)).catch(setError);
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!rows) return <Spinner />;

  return (
    <div>
      <div className="card card-pad mb">
        <h3>Awaiting Your Decision</h3>
        <div className="muted">Requests routed to your stage of the ED → CFO → MD approval chain. Open a request to approve, reject or return it.</div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Reference</th><th>Vendor</th><th>Initiated By</th><th className="right">Total</th><th>Status</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td><Link to={`/requests/${r._id}`}>{r.referenceNumber}</Link></td>
                  <td>{r.vendorName || r.vendor?.name}</td>
                  <td>{r.initiatedBy?.fullName}</td>
                  <td className="right">{fmtMoney(r.totalCost)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="muted">{fmtDate(r.submittedAt)}</td>
                  <td><Link className="btn btn-sm" to={`/requests/${r._id}`}>Review</Link></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="empty">Nothing awaiting your approval.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
