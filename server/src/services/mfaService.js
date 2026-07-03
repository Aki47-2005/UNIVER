import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { env } from '../config/env.js';

authenticator.options = { window: 1 };

export function generateMfaSecret() {
  return authenticator.generateSecret();
}

export function buildOtpAuthUrl(username, secret) {
  return authenticator.keyuri(username, env.MFA_ISSUER, secret);
}

export async function buildQrDataUrl(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl);
}

export function verifyToken(token, secret) {
  if (!token || !secret) return false;
  try {
    return authenticator.verify({ token: String(token).trim(), secret });
  } catch {
    return false;
  }
}

// Convenience for tests / seed: produce a current valid token for a secret.
export function currentToken(secret) {
  return authenticator.generate(secret);
}

export default { generateMfaSecret, buildOtpAuthUrl, buildQrDataUrl, verifyToken, currentToken };
