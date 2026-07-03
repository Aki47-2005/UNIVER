import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { Spinner, ErrorBox } from '../components/common.jsx';
import { fmtMoney, fmtDate, STATUS_LABELS } from '../utils/constants.js';

const TABS = [
  { key: 'spend-by-vendor', label: 'Spend by Vendor' },
  { key: 'spend-by-department', label: 'Spend by Department' },
  { key: 'pending-approvals', label: 'Pending Approvals' },
  { key: 'turnaround', label: 'Approval Turnaround' },
];

function toCSV(rows) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const lines = [keys.join(',')];
  rows.forEach((r) => lines.push(keys.map((k) => JSON.stringify(r[k] ?? '')).join(',')));
  return lines.join('\n');
}

function download(name, content) {
  const blob = new Blob([content], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [tab, setTab] = useState('spend-by-vendor');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    api.get(`/reports/${tab}`).then((r) => setData(r.data)).catch(setError);
  }, [tab]);

  const renderTable = () => {
    if (!data) return <Spinner />;
    if (tab === 'turnaround') {
      return (
        <>
          <div className="info-box mb">Average approval turnaround: <strong>{data.averageHours} hours</strong> across {data.rows.length} fully-approved requests.</div>
          <table>
            <thead><tr><th>Reference</th><th>Vendor</th><th className="right">Total</th><th>Submitted</th><th>Approved</th><th className="right">Hours</th></tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i}><td>{r.referenceNumber}</td><td>{r.vendorName}</td><td className="right">{fmtMoney(r.totalCost)}</td><td className="muted">{fmtDate(r.submittedAt)}</td><td className="muted">{fmtDate(r.fullyApprovedAt)}</td><td className="right">{r.turnaroundHours}</td></tr>
              ))}
              {!data.rows.length && <tr><td colSpan={6} className="empty">No data.</td></tr>}
            </tbody>
          </table>
        </>
      );
    }
    if (tab === 'pending-approvals') {
      return (
        <table>
          <thead><tr><th>Stage</th><th className="right">Count</th><th className="right">Value</th></tr></thead>
          <tbody>
            {data.rows.map((r) => (<tr key={r._id}><td>{STATUS_LABELS[r._id] || r._id}</td><td className="right">{r.count}</td><td className="right">{fmtMoney(r.totalValue)}</td></tr>))}
            {!data.rows.length && <tr><td colSpan={3} className="empty">Nothing pending.</td></tr>}
          </tbody>
        </table>
      );
    }
    // spend reports
    return (
      <table>
        <thead><tr><th>{tab === 'spend-by-vendor' ? 'Vendor' : 'Department'}</th><th className="right">Requests</th><th className="right">Total Spend</th></tr></thead>
        <tbody>
          {data.rows.map((r) => (<tr key={r._id}><td>{r._id}</td><td className="right">{r.requestCount}</td><td className="right">{fmtMoney(r.totalSpend)}</td></tr>))}
          {!data.rows.length && <tr><td colSpan={3} className="empty">No approved spend yet.</td></tr>}
        </tbody>
      </table>
    );
  };

  return (
    <div>
      <ErrorBox error={error} />
      <div className="flex between items-center mb">
        <div className="flex gap-sm">
          {TABS.map((t) => (
            <button key={t.key} className={`btn btn-sm ${tab === t.key ? '' : 'btn-outline'}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
        {data?.rows?.length > 0 && (
          <button className="btn btn-outline btn-sm" onClick={() => download(`${tab}.csv`, toCSV(data.rows))}>Export CSV</button>
        )}
      </div>
      <div className="card"><div className="table-wrap card-pad">{renderTable()}</div></div>
    </div>
  );
}
