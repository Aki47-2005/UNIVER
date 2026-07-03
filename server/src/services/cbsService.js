import { env } from '../config/env.js';

// Mock Core Banking System integration (FR-21, NFR-09).
// Simulates a secure API call to verify the vendor/expense account and post the
// approved payment, with automatic retry logic. In production this module would
// issue an authenticated HTTPS request to the real CBS endpoint.

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Deterministic mock: verifies the account exists and returns a confirmation ref.
// A vendor with no bankAccountRef is treated as an unverifiable account.
async function attemptPost({ vendorName, bankAccountRef, amount, reference }) {
  await sleep(20);
  if (env.CBS_BASE_URL !== 'mock') {
    // Placeholder for real HTTP integration.
    throw new Error(`Real CBS endpoint not configured for URL ${env.CBS_BASE_URL}`);
  }
  if (!bankAccountRef) {
    throw new Error(`Vendor account for "${vendorName}" could not be verified in CBS`);
  }
  const confirmation = `CBS-${Date.now()}-${Math.floor(Math.random() * 1e6)
    .toString()
    .padStart(6, '0')}`;
  return { confirmation, amount, reference };
}

/**
 * Post an approved payment to the CBS with retry (NFR-09).
 * Returns { success, cbsReference, attempts, error }.
 */
export async function postPaymentToCBS(payload, { maxRetries = env.CBS_MAX_RETRIES } = {}) {
  let attempts = 0;
  let lastError;
  while (attempts < maxRetries) {
    attempts += 1;
    try {
      const res = await attemptPost(payload);
      return { success: true, cbsReference: res.confirmation, attempts, error: null };
    } catch (err) {
      lastError = err;
    }
  }
  return { success: false, cbsReference: null, attempts, error: lastError?.message || 'CBS posting failed' };
}

export default { postPaymentToCBS };
