import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { Spinner, ErrorBox, Modal } from '../components/common.jsx';
import { ROLE_LABELS, ALL_ROLES, APPROVER_ROLES } from '../utils/constants.js';

const emptyUser = { employeeId: '', username: '', fullName: '', email: '', phone: '', department: '', role: 'PROCUREMENT_OFFICER', password: '' };

export default function Users() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // 'new' | user._id
  const [form, setForm] = useState(emptyUser);
  const [delModal, setDelModal] = useState(null); // user for delegation
  const [delTo, setDelTo] = useState('');

  const load = () => api.get('/users').then((r) => setRows(r.data.users)).catch(setError);
  useEffect(load, []);

  const openNew = () => { setForm(emptyUser); setModal('new'); };
  const openEdit = (u) => { setForm({ ...emptyUser, ...u, password: '' }); setModal(u._id); };

  const save = async () => {
    setError(null);
    try {
      if (modal === 'new') await api.post('/users', form);
      else {
        const body = { ...form };
        if (!body.password) delete body.password;
        await api.patch(`/users/${modal}`, body);
      }
      setModal(null); load();
    } catch (err) { setError(err); }
  };

  const saveDelegation = async (active) => {
    try { await api.put(`/users/${delModal._id}/delegation`, { delegateTo: delTo, active }); setDelModal(null); load(); }
    catch (err) { setError(err); }
  };

  if (error && !modal && !delModal) return <ErrorBox error={error} />;
  if (!rows) return <Spinner />;

  return (
    <div>
      <div className="flex between items-center mb">
        <h3 style={{ margin: 0 }}>User Management</h3>
        <button className="btn" onClick={openNew}>+ New User</button>
      </div>
      <div className="card"><div className="table-wrap">
        <table>
          <thead><tr><th>Employee ID</th><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Delegation</th><th /></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u._id}>
                <td>{u.employeeId}</td><td>{u.fullName}</td><td>{u.username}</td><td>{ROLE_LABELS[u.role]}</td>
                <td><span className={`badge ${u.isActive ? 'badge-green' : 'badge-red'}`}>{u.isActive ? 'Active' : 'Disabled'}</span></td>
                <td>{u.delegationActive ? <span className="badge badge-amber">→ {u.delegateTo?.fullName || 'delegate'}</span> : '—'}</td>
                <td className="flex gap-sm">
                  <button className="btn btn-outline btn-sm" onClick={() => openEdit(u)}>Edit</button>
                  {APPROVER_ROLES.includes(u.role) && <button className="btn btn-outline btn-sm" onClick={() => { setDelModal(u); setDelTo(u.delegateTo?._id || ''); }}>Delegate</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>

      {modal && (
        <Modal title={modal === 'new' ? 'New User' : 'Edit User'} onClose={() => setModal(null)}>
          <ErrorBox error={error} />
          {modal === 'new' && (
            <div className="field-row">
              <div className="field"><label>Employee ID *</label><input value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} /></div>
              <div className="field"><label>Username *</label><input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
            </div>
          )}
          <div className="field"><label>Full Name *</label><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="field-row">
            <div className="field"><label>Email *</label><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          </div>
          <div className="field-row">
            <div className="field"><label>Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
            <div className="field"><label>Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
          </div>
          <div className="field"><label>{modal === 'new' ? 'Password * (min 8 chars)' : 'Reset Password (leave blank to keep)'}</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          {modal !== 'new' && (
            <div className="field"><label>Active</label>
              <select value={form.isActive ? '1' : '0'} onChange={(e) => setForm({ ...form, isActive: e.target.value === '1' })}>
                <option value="1">Active</option><option value="0">Disabled</option>
              </select>
            </div>
          )}
          <div className="flex gap right mt">
            <button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn" onClick={save}>Save</button>
          </div>
        </Modal>
      )}

      {delModal && (
        <Modal title={`Delegate approval authority — ${delModal.fullName}`} onClose={() => setDelModal(null)}>
          <ErrorBox error={error} />
          <div className="muted mb">During leave/unavailability, route this approver&apos;s decisions to an alternate (FR-16).</div>
          <div className="field"><label>Delegate to</label>
            <select value={delTo} onChange={(e) => setDelTo(e.target.value)}>
              <option value="">Select a user…</option>
              {rows.filter((u) => u._id !== delModal._id && u.isActive).map((u) => <option key={u._id} value={u._id}>{u.fullName} ({ROLE_LABELS[u.role]})</option>)}
            </select>
          </div>
          <div className="flex gap right mt">
            <button className="btn btn-outline" onClick={() => saveDelegation(false)}>Disable Delegation</button>
            <button className="btn" disabled={!delTo} onClick={() => saveDelegation(true)}>Activate Delegation</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
