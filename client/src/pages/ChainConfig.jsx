import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { Spinner, ErrorBox } from '../components/common.jsx';
import { ROLE_LABELS, APPROVER_ROLES } from '../utils/constants.js';

export default function ChainConfig() {
  const [stages, setStages] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/chain-config').then((r) => setStages(r.data.config.stages)).catch(setError);
  }, []);

  const move = (i, dir) => {
    const next = [...stages];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setStages(next);
  };
  const remove = (i) => setStages(stages.filter((_, idx) => idx !== i));
  const add = (role) => { if (!stages.includes(role)) setStages([...stages, role]); };

  const save = async () => {
    setError(null); setSaved(false);
    try { await api.put('/chain-config', { stages }); setSaved(true); }
    catch (err) { setError(err); }
  };

  if (error && !stages) return <ErrorBox error={error} />;
  if (!stages) return <Spinner />;

  const available = APPROVER_ROLES.filter((r) => !stages.includes(r));

  return (
    <div>
      <div className="card card-pad" style={{ maxWidth: 620 }}>
        <h3>Approval Chain Configuration</h3>
        <div className="muted mb">Configure the sequential approval chain without code changes (FR-24). New submissions follow this order.</div>
        <ErrorBox error={error} />
        {saved && <div className="success-box">Approval chain updated.</div>}
        <ol style={{ paddingLeft: 18 }}>
          {stages.map((role, i) => (
            <li key={role} style={{ marginBottom: 10 }}>
              <div className="flex between items-center">
                <strong>{ROLE_LABELS[role]}</strong>
                <span className="flex gap-sm">
                  <button className="btn btn-outline btn-sm" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                  <button className="btn btn-outline btn-sm" onClick={() => move(i, 1)} disabled={i === stages.length - 1}>↓</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => remove(i)} disabled={stages.length === 1}>✕</button>
                </span>
              </div>
            </li>
          ))}
        </ol>
        {available.length > 0 && (
          <div className="mt">
            <label>Add approver stage</label>
            <div className="flex gap-sm">
              {available.map((r) => <button key={r} className="btn btn-outline btn-sm" onClick={() => add(r)}>+ {ROLE_LABELS[r]}</button>)}
            </div>
          </div>
        )}
        <div className="mt"><button className="btn" onClick={save}>Save Chain</button></div>
      </div>
    </div>
  );
}
