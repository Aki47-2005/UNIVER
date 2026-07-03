import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '', otp: '' });
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form);
      navigate('/');
    } catch (err) {
      if (err.response?.status === 206 && err.response?.data?.mfaRequired) {
        setMfaRequired(true);
        setError('');
      } else {
        setError(err.response?.data?.error || 'Login failed');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h1>NAVISION</h1>
        <div className="sub">Vendor Procurement &amp; Purchase Approval System — Tropical Bank Ltd</div>
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label>Username</label>
          <input autoFocus value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </div>
        <div className="field">
          <label>Password</label>
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        {mfaRequired && (
          <div className="field">
            <label>MFA one-time code</label>
            <input value={form.otp} onChange={(e) => setForm({ ...form, otp: e.target.value })} placeholder="6-digit code" />
            <div className="info-box mt">Multi-factor authentication is enabled for this account.</div>
          </div>
        )}
        <button className="btn" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
        <div className="muted mt" style={{ fontSize: 12 }}>
          Demo users: <code className="mono">admin</code>, <code className="mono">procurement</code>,{' '}
          <code className="mono">ed</code>, <code className="mono">cfo</code>, <code className="mono">md</code>,{' '}
          <code className="mono">audit</code> · password <code className="mono">Password@123</code>
        </div>
      </form>
    </div>
  );
}
