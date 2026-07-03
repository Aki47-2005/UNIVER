import { STATUS_LABELS, STATUS_CLASS, ROLE_LABELS, APPROVER_ROLES } from '../utils/constants.js';

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_CLASS[status] || 'badge-gray'}`}>{STATUS_LABELS[status] || status}</span>;
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="spinner">{label}</div>;
}

export function ErrorBox({ error }) {
  if (!error) return null;
  const msg = error?.response?.data?.error || error?.message || String(error);
  return <div className="error-box">{msg}</div>;
}

// Visual ED -> CFO -> MD progress for a request status.
export function ChainProgress({ status, chain = APPROVER_ROLES }) {
  const stageOf = {
    PENDING_ED_APPROVAL: 0,
    PENDING_CFO_APPROVAL: 1,
    PENDING_MD_APPROVAL: 2,
    FULLY_APPROVED: chain.length,
    REJECTED: -1,
  };
  const current = stageOf[status] ?? -2;
  const shortLabel = { EXECUTIVE_DIRECTOR: 'ED', CHIEF_FINANCE_OFFICER: 'CFO', MANAGING_DIRECTOR: 'MD' };
  return (
    <span className="pill-chain">
      {chain.map((role, i) => {
        let cls = 'step';
        if (status === 'REJECTED') cls += i < current ? ' done' : '';
        else if (i < current) cls += ' done';
        else if (i === current) cls += ' current';
        return (
          <span key={role}>
            <span className={cls}>{shortLabel[role] || ROLE_LABELS[role]}</span>
            {i < chain.length - 1 && <span className="arrow"> → </span>}
          </span>
        );
      })}
    </span>
  );
}

export function Modal({ title, children, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
