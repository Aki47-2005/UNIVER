import { useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBox } from '../components/common.jsx';
import { ROLE_LABELS } from '../utils/constants.js';

export default function Profile() {
  const { user, refresh } = useAuth();
  const [setup, setSetup] = useState(null); // { qr, secret }
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const startSetup = async () => {
    setError(null);
    try { const { data } = await api.post('/auth/mfa/setup'); setSetup(data); }
    catch (err) { setError(err); }
  };

  const enable = async () => {
    setError(null);
    try { await api.post('/auth/mfa/enable', { otp }); setDone(true); setSetup(null); refresh(); }
    catch (err) { setError(err); }
  };

  return (
    <div className="grid grid-2">
      <div className="card card-pad">
        <h3>Profile</h3>
        <table><tbody>
          <tr><td className="muted">Name</td><td>{user.fullName}</td></tr>
          <tr><td className="muted">Username</td><td>{user.username}</td></tr>
          <tr><td className="muted">Employee ID</td><td>{user.employeeId}</td></tr>
          <tr><td className="muted">Role</td><td>{ROLE_LABELS[user.role]}</td></tr>
          <tr><td className="muted">Email</td><td>{user.email}</td></tr>
          <tr><td className="muted">Department</td><td>{user.department || '—'}</td></tr>
        </tbody></table>
      </div>

      <div className="card card-pad">
        <h3>Multi-Factor Authentication</h3>
        <ErrorBox error={error} />
        {user.mfaEnabled || done ? (
          <div className="success-box">MFA is enabled on your account. You will be asked for a one-time code at login and before finalizing approvals.</div>
        ) : (
          <>
            <div className="muted mb">MFA is mandatory per the Bank&apos;s security policy (NFR-05). Scan the QR with Google Authenticator / Microsoft Authenticator.</div>
            {!setup ? (
              <button className="btn" onClick={startSetup}>Set up MFA</button>
            ) : (
              <div>
                <div className="qr mb">{setup.qr && <img src={setup.qr} alt="MFA QR code" />}</div>
                <div className="muted mb" style={{ fontSize: 12 }}>Or enter this secret manually: <code className="mono">{setup.secret}</code></div>
                <div className="field"><label>Enter the 6-digit code to confirm</label><input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" /></div>
                <button className="btn btn-green" disabled={!otp} onClick={enable}>Enable MFA</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
