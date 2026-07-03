import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, ErrorBox, StatusBadge, ChainProgress, Modal } from '../components/common.jsx';
import { fmtMoney, fmtDate, ROLE_LABELS } from '../utils/constants.js';

const PENDING_FOR_ROLE = {
  EXECUTIVE_DIRECTOR: 'PENDING_ED_APPROVAL',
  CHIEF_FINANCE_OFFICER: 'PENDING_CFO_APPROVAL',
  MANAGING_DIRECTOR: 'PENDING_MD_APPROVAL',
};

export default function PurchaseRequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null); // { decision }
  const [comment, setComment] = useState('');
  const [otp, setOtp] = useState('');
  const [needOtp, setNeedOtp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);

  const load = useCallback(() => {
    api.get(`/purchase-requests/${id}`).then((r) => setData(r.data)).catch(setError);
  }, [id]);
  useEffect(load, [load]);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;
  const pr = data.purchaseRequest;
  const po = data.purchaseOrder;

  const isInitiator = String(pr.initiatedBy?._id || pr.initiatedBy) === String(user._id);
  const canEdit = isInitiator && ['DRAFT', 'RETURNED_FOR_CORRECTION'].includes(pr.status);
  const canApprove = PENDING_FOR_ROLE[user.role] === pr.status && !isInitiator;

  const submit = async () => {
    setBusy(true);
    try { await api.post(`/purchase-requests/${id}/submit`); load(); }
    catch (err) { setError(err); }
    finally { setBusy(false); }
  };

  const uploadFile = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try { await api.post(`/purchase-requests/${id}/attachments`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); setFile(null); load(); }
    catch (err) { setError(err); }
  };

  const openDecision = (decision) => { setDecisionModal({ decision }); setComment(''); setOtp(''); setNeedOtp(false); };

  const submitDecision = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/purchase-requests/${id}/decision`, { decision: decisionModal.decision, comment, otp });
      setDecisionModal(null);
      load();
    } catch (err) {
      if (err.response?.status === 206) { setNeedOtp(true); }
      else setError(err);
    } finally { setBusy(false); }
  };

  const decisionLabel = { APPROVE: 'Approve', REJECT: 'Reject', RETURN: 'Return for Correction' };

  return (
    <div>
      <ErrorBox error={error} />
      <div className="flex between items-center mb">
        <div>
          <h2 style={{ margin: 0 }}>{pr.referenceNumber || 'Draft Purchase Request'}</h2>
          <div className="muted mt" style={{ fontSize: 13 }}>
            <StatusBadge status={pr.status} /> &nbsp; <ChainProgress status={pr.status} />
          </div>
        </div>
        <div className="flex gap">
          {canEdit && <button className="btn btn-green" onClick={submit} disabled={busy}>Submit for Approval</button>}
          {canApprove && (
            <>
              <button className="btn btn-green" onClick={() => openDecision('APPROVE')}>Approve</button>
              <button className="btn btn-orange" onClick={() => openDecision('RETURN')}>Return</button>
              <button className="btn btn-red" onClick={() => openDecision('REJECT')}>Reject</button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card card-pad">
          <h3>Request Details</h3>
          <table><tbody>
            <tr><td className="muted">Vendor</td><td>{pr.vendor?.name || pr.vendorName}</td></tr>
            <tr><td className="muted">Tax ID</td><td>{pr.vendor?.taxId || '—'}</td></tr>
            <tr><td className="muted">Department</td><td>{pr.department || '—'}</td></tr>
            <tr><td className="muted">Initiated By</td><td>{pr.initiatedBy?.fullName}</td></tr>
            <tr><td className="muted">Submitted</td><td>{fmtDate(pr.submittedAt)}</td></tr>
            <tr><td className="muted">Justification</td><td>{pr.justification || '—'}</td></tr>
          </tbody></table>
        </div>

        <div className="card card-pad">
          <h3>Purchase Order &amp; CBS</h3>
          {po ? (
            <table><tbody>
              <tr><td className="muted">PO Number</td><td>{po.poNumber}</td></tr>
              <tr><td className="muted">CBS Status</td><td>
                <span className={`badge ${po.cbsStatus === 'POSTED' ? 'badge-green' : po.cbsStatus === 'FAILED' ? 'badge-red' : 'badge-amber'}`}>{po.cbsStatus}</span>
              </td></tr>
              <tr><td className="muted">CBS Reference</td><td>{po.cbsReference || '—'}</td></tr>
              <tr><td className="muted">CBS Attempts</td><td>{po.cbsAttempts}</td></tr>
              {po.cbsLastError && <tr><td className="muted">Last Error</td><td className="badge badge-red">{po.cbsLastError}</td></tr>}
            </tbody></table>
          ) : <div className="muted">A Purchase Order is generated automatically once the request receives final MD approval.</div>}
        </div>
      </div>

      <div className="card card-pad mt">
        <h3>Line Items</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Description</th><th className="right">Qty</th><th className="right">Unit Price</th><th className="right">Extended Cost</th></tr></thead>
            <tbody>
              {pr.lineItems.map((li) => (
                <tr key={li._id}><td>{li.description}</td><td className="right">{li.quantity}</td><td className="right">{fmtMoney(li.unitPrice)}</td><td className="right">{fmtMoney(li.extendedCost)}</td></tr>
              ))}
              <tr><td colSpan={3} className="right"><strong>Total</strong></td><td className="right"><strong>{fmtMoney(pr.totalCost)}</strong></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-2 mt">
        <div className="card card-pad">
          <h3>Approval Timeline</h3>
          <ul className="timeline">
            {pr.timeline?.length ? pr.timeline.map((t) => (
              <li key={t._id}>
                <div className="t-action">{t.action.replace(/_/g, ' ')} {t.stage && t.stage !== 'PROCUREMENT_OFFICER' && <span className="muted">· {ROLE_LABELS[t.stage] || t.stage}</span>}</div>
                <div className="t-meta">{t.actorName || 'System'} — {fmtDate(t.at)}</div>
                {t.comment && <div className="t-comment">“{t.comment}”</div>}
              </li>
            )) : <div className="muted">No actions yet.</div>}
          </ul>
        </div>

        <div className="card card-pad">
          <h3>Attachments</h3>
          {pr.attachments?.length ? (
            <ul>
              {pr.attachments.map((a) => (
                <li key={a._id}><a href={`/api/purchase-requests/${id}/attachments/${a._id}`} target="_blank" rel="noreferrer">{a.originalName}</a> <span className="muted">({Math.round(a.size / 1024)} KB)</span></li>
              ))}
            </ul>
          ) : <div className="muted">No attachments.</div>}
          {canEdit && (
            <div className="mt">
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0])} />
              <button className="btn btn-outline btn-sm mt" onClick={uploadFile} disabled={!file}>Upload (PDF/JPEG/PNG, ≤10MB)</button>
            </div>
          )}
        </div>
      </div>

      {decisionModal && (
        <Modal title={`${decisionLabel[decisionModal.decision]} — ${pr.referenceNumber}`} onClose={() => setDecisionModal(null)}>
          {decisionModal.decision !== 'APPROVE' && (
            <div className="field">
              <label>Comment (required)</label>
              <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
          )}
          {decisionModal.decision === 'APPROVE' && (
            <div className="field"><label>Comment (optional)</label><textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
          )}
          {needOtp && (
            <div className="field">
              <label>MFA re-verification code</label>
              <input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="6-digit code" />
              <div className="info-box mt">Step-up MFA is required to finalize an approval decision.</div>
            </div>
          )}
          <div className="flex gap right mt">
            <button className="btn btn-outline" onClick={() => setDecisionModal(null)}>Cancel</button>
            <button className="btn" disabled={busy || (decisionModal.decision !== 'APPROVE' && !comment.trim())} onClick={submitDecision}>Confirm {decisionLabel[decisionModal.decision]}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
