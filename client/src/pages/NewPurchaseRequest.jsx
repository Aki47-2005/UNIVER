import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { ErrorBox, Modal } from '../components/common.jsx';
import { fmtMoney } from '../utils/constants.js';

const emptyItem = () => ({ description: '', quantity: 1, unitPrice: 0 });

export default function NewPurchaseRequest() {
  const navigate = useNavigate();
  const [vendors, setVendors] = useState([]);
  const [vendor, setVendor] = useState('');
  const [department, setDepartment] = useState('');
  const [justification, setJustification] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [newVendor, setNewVendor] = useState({ name: '', taxId: '', bankAccountRef: '', phone: '', email: '' });

  useEffect(() => {
    api.get('/vendors').then((r) => setVendors(r.data.vendors));
  }, []);

  // FR-07/FR-08: live extended cost + running total computed client-side
  const computed = useMemo(() => {
    let total = 0;
    const rows = items.map((it) => {
      const ext = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
      total += ext;
      return { ...it, extendedCost: Math.round((ext + Number.EPSILON) * 100) / 100 };
    });
    return { rows, total: Math.round((total + Number.EPSILON) * 100) / 100 };
  }, [items]);

  const setItem = (i, key, val) => setItems(items.map((it, idx) => (idx === i ? { ...it, [key]: val } : it)));
  const addItem = () => setItems([...items, emptyItem()]);
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));

  const createVendorInline = async () => {
    try {
      const { data } = await api.post('/vendors', newVendor);
      setVendors([...vendors, data.vendor]);
      setVendor(data.vendor._id);
      setShowVendorModal(false);
      setNewVendor({ name: '', taxId: '', bankAccountRef: '', phone: '', email: '' });
    } catch (err) {
      setError(err);
    }
  };

  const save = async (submitAfter) => {
    setError(null);
    setBusy(true);
    try {
      const payload = {
        vendor,
        department,
        justification,
        lineItems: items.map((it) => ({ description: it.description, quantity: Number(it.quantity), unitPrice: Number(it.unitPrice) })),
      };
      const { data } = await api.post('/purchase-requests', payload);
      const id = data.purchaseRequest._id;
      if (submitAfter) {
        await api.post(`/purchase-requests/${id}/submit`);
      }
      navigate(`/requests/${id}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const valid = vendor && items.length > 0 && items.every((it) => it.description && Number(it.quantity) > 0 && Number(it.unitPrice) >= 0);

  return (
    <div>
      <ErrorBox error={error} />
      <div className="card card-pad mb">
        <h3>Vendor &amp; Details</h3>
        <div className="field-row">
          <div className="field">
            <label>Vendor</label>
            <div className="flex gap">
              <select value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">Select a vendor…</option>
                {vendors.map((v) => <option key={v._id} value={v._id}>{v.name}</option>)}
              </select>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowVendorModal(true)}>+ New</button>
            </div>
          </div>
          <div className="field">
            <label>Requesting Department</label>
            <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. IT, Operations" />
          </div>
        </div>
        <div className="field">
          <label>Justification (optional)</label>
          <textarea rows={2} value={justification} onChange={(e) => setJustification(e.target.value)} />
        </div>
      </div>

      <div className="card card-pad mb">
        <h3>Line Items</h3>
        <div className="line-item-row muted" style={{ fontSize: 12, fontWeight: 600 }}>
          <div>Item Description</div><div>Qty</div><div>Unit Price</div><div className="right">Extended Cost</div><div />
        </div>
        {computed.rows.map((it, i) => (
          <div className="line-item-row" key={i}>
            <input value={it.description} placeholder="Item description" onChange={(e) => setItem(i, 'description', e.target.value)} />
            <input type="number" min="0" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} />
            <input type="number" min="0" step="0.01" value={it.unitPrice} onChange={(e) => setItem(i, 'unitPrice', e.target.value)} />
            <div className="ext">{fmtMoney(it.extendedCost)}</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem(i)} disabled={items.length === 1}>✕</button>
          </div>
        ))}
        <button type="button" className="btn btn-outline btn-sm mt" onClick={addItem}>+ Add Line Item</button>
        <div className="flex between items-center mt" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <span className="muted">Total Purchase Cost (auto-computed)</span>
          <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--navy)' }}>{fmtMoney(computed.total)}</span>
        </div>
      </div>

      <div className="flex gap">
        <button className="btn btn-outline" disabled={!valid || busy} onClick={() => save(false)}>Save as Draft</button>
        <button className="btn btn-green" disabled={!valid || busy} onClick={() => save(true)}>Submit for Approval</button>
      </div>
      <div className="muted mt" style={{ fontSize: 12 }}>Attachments can be added to the request after saving, from its detail page.</div>

      {showVendorModal && (
        <Modal title="Register New Vendor" onClose={() => setShowVendorModal(false)}>
          <div className="field"><label>Vendor Name *</label><input value={newVendor.name} onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })} /></div>
          <div className="field-row">
            <div className="field"><label>Tax / Registration ID</label><input value={newVendor.taxId} onChange={(e) => setNewVendor({ ...newVendor, taxId: e.target.value })} /></div>
            <div className="field"><label>Bank Account Ref (for CBS)</label><input value={newVendor.bankAccountRef} onChange={(e) => setNewVendor({ ...newVendor, bankAccountRef: e.target.value })} /></div>
          </div>
          <div className="field-row">
            <div className="field"><label>Phone</label><input value={newVendor.phone} onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })} /></div>
            <div className="field"><label>Email</label><input value={newVendor.email} onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })} /></div>
          </div>
          <div className="flex gap right mt">
            <button className="btn btn-outline" onClick={() => setShowVendorModal(false)}>Cancel</button>
            <button className="btn" disabled={!newVendor.name} onClick={createVendorInline}>Save Vendor</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
