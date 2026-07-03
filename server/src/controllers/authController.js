import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import {
  generateMfaSecret,
  buildOtpAuthUrl,
  buildQrDataUrl,
  verifyToken,
} from '../services/mfaService.js';
import { recordAudit } from '../services/auditService.js';
import { AUDIT_ACTIONS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// POST /api/auth/login  { username, password, otp }
export const login = asyncHandler(async (req, res) => {
  const { username, password, otp } = req.body;
  const user = await User.findOne({ username: String(username || '').toLowerCase() }).select(
    '+passwordHash +mfaSecret'
  );

  const invalid = () => res.status(401).json({ error: 'Invalid credentials' });
  if (!user || !user.isActive) return invalid();

  const passOk = await user.verifyPassword(password || '');
  if (!passOk) {
    await recordAudit({
      actor: user,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      entityType: 'User',
      entityId: user._id,
      sourceIp: req.ip,
    });
    return invalid();
  }

  // MFA is mandatory when enabled (FR-02, NFR-05).
  if (user.mfaEnabled) {
    if (!otp) {
      return res.status(206).json({ mfaRequired: true, message: 'Enter your MFA one-time code' });
    }
    if (!verifyToken(otp, user.mfaSecret)) {
      await recordAudit({
        actor: user,
        action: AUDIT_ACTIONS.LOGIN_FAILED,
        entityType: 'User',
        entityId: user._id,
        after: { reason: 'bad_otp' },
        sourceIp: req.ip,
      });
      return res.status(401).json({ error: 'Invalid MFA code' });
    }
  }

  user.lastLoginAt = new Date();
  await user.save();
  await recordAudit({
    actor: user,
    action: AUDIT_ACTIONS.LOGIN,
    entityType: 'User',
    entityId: user._id,
    sourceIp: req.ip,
  });

  const token = signToken(user);
  return res.json({ token, user: user.toSafeJSON() });
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

// POST /api/auth/mfa/setup  -> returns provisioning secret + QR (not yet enabled)
export const setupMfa = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+mfaSecret');
  const secret = generateMfaSecret();
  user.mfaSecret = secret;
  await user.save();

  const otpauth = buildOtpAuthUrl(user.username, secret);
  const qr = await buildQrDataUrl(otpauth);
  res.json({ secret, otpauthUrl: otpauth, qr });
});

// POST /api/auth/mfa/enable  { otp }  -> confirm and enable MFA
export const enableMfa = asyncHandler(async (req, res) => {
  const { otp } = req.body;
  const user = await User.findById(req.user._id).select('+mfaSecret');
  if (!user.mfaSecret) return res.status(400).json({ error: 'Run MFA setup first' });
  if (!verifyToken(otp, user.mfaSecret)) return res.status(400).json({ error: 'Invalid MFA code' });
  user.mfaEnabled = true;
  await user.save();
  res.json({ message: 'MFA enabled', mfaEnabled: true });
});

// POST /api/auth/reverify  { otp }  -> step-up MFA check before an approval (NFR-05)
export const reverifyMfa = asyncHandler(async (req, res) => {
  const { otp } = req.body;
  const user = await User.findById(req.user._id).select('+mfaSecret');
  if (!user.mfaEnabled) return res.json({ verified: true, note: 'MFA not enabled for this account' });
  const ok = verifyToken(otp, user.mfaSecret);
  return res.status(ok ? 200 : 401).json({ verified: ok });
});
