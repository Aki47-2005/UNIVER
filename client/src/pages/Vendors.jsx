import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, ErrorBox, Modal } from '../components/common.jsx';

const empty = { name: '', contactPerson: '', taxId: '', bankAccountRef: '', phone: '', email: '', address: '' };

export default function Vendors() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // vendor being edited or 'new'
  const [form, setForm] = useState(empty);

  const canManage = ['SYSTEM_ADMIN', 'PROCUREMENT_OFFICER'].includes(user.role);
  const load = () => api.get('/vendors').then((r) => setRows(r.data.vendors)).catch(setError);
  useEffect(load, []);

  const openNew = () => { setForm(empty); setModal('new'); };
  const openEdit = (v) => { setForm({ ...empty, ...v }); setModal(v._id); };

  const save = async () => {
    try {
      if (modal === 'new') await api.post('/vendors', form);
      else await api.patch(`/vendors/${modal}`, form);
      setModal(null); load();
    } catch (err) { setError(err); }
  };

  if (error) return <ErrorBox error={error} />;
  if (!rows) return <Spinner />;

  return (
    <div>
      <div className="flex between items-center mb">
        <h3 style={{ margin: 0 }}>Vendor Master Records</h3>
        {canManage && <button className="btn" onClick={openNew}>+ New Vendor</button>}
      </div>
      <div className="card"><div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Contact</th><th>Tax ID</th><th>Bank Ref</th><th>Phone</th><th /></tr></thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v._id}>
                <td>{v.name}</td><td>{v.contactPerson || '—'}</td><td>{v.taxId || '—'}</td>
                <td>{v.bankAccountRef || <span className="badge badge-red">missing</span>}</td><td>{v.phone || '—'}</td>
                <td>{canManage && <button className="btn btn-outline btn-sm" onClick={() => openEdit(v)}>Edit</button>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="empty">No vendors yet.</td></tr>}
          </tbody>
        </table>
      </div></div>

      {modal && (
        <Modal title={modal === 'new' ? 'New Vendor' : 'Edit Vendor'} onClose={() => setModal(null)}>
          <div className="field"><label>Name *</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field-row">
            <div className="field"><label>Contact Person</label><input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
            <div className="field"><label>Tax / Reg. ID</label><input value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} /></div>
          </div>
          <div className="field-row">
            <div className="field"><label>Bank Account Ref (CBS)</label><input value={form.bankAccountRef} onChange={(e) => setForm({ ...form, bankAccountRef: e.target.value })} /></div>
            <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          </div>
          <div className="field"><label>Email</label><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="field"><label>Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="flex gap right mt">
            <button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn" disabled={!form.name} onClick={save}>Save</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
