import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { Spinner, ErrorBox } from '../components/common.jsx';
import { fmtDate } from '../utils/constants.js';

export default function Audit() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ action: '', actorRole: '', from: '', to: '' });

  const load = () => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    api.get(`/reports/audit?${params}`).then((r) => setRows(r.data.rows)).catch(setError);
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <ErrorBox error={error} />
      <div className="card card-pad mb">
        <h3>Audit &amp; Compliance Trail</h3>
        <div className="muted mb">Immutable, append-only log of every state-changing action (NFR-11/NFR-12). Filter and export for Internal Audit.</div>
        <div className="field-row">
          <div className="field"><label>Action</label>
            <select value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })}>
              <option value="">All</option>
              {['LOGIN', 'PR_CREATE', 'PR_SUBMIT', 'PR_APPROVE', 'PR_REJECT', 'PR_RETURN', 'PO_GENERATE', 'CBS_POST', 'CBS_POST_FAILED', 'USER_CREATE', 'VENDOR_CREATE', 'CHAIN_CONFIG_UPDATE'].map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="field"><label>From</label><input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></div>
          <div className="field"><label>To</label><input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></div>
          <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}><button className="btn" onClick={load}>Apply</button></div>
        </div>
      </div>

      {!rows ? <Spinner /> : (
        <div className="card"><div className="table-wrap">
          <table>
            <thead><tr><th>Timestamp</th><th>Actor</th><th>Role</th><th>Action</th><th>Entity</th><th>Source IP</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="muted">{fmtDate(r.at)}</td><td>{r.actorName || '—'}</td><td>{r.actorRole || '—'}</td>
                  <td><span className="badge badge-gray">{r.action}</span></td>
                  <td>{r.entityType} {r.entityId ? <span className="muted mono">{String(r.entityId).slice(-6)}</span> : ''}</td>
                  <td className="muted">{r.sourceIp || '—'}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="empty">No audit records match.</td></tr>}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
