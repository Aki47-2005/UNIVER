import { AuditTrail } from '../models/AuditTrail.js';

/**
 * Append an immutable audit record (NFR-11). Never throws into the caller path
 * for logging failures — audit persistence is best-effort and independent of
 * the primary business transaction outcome.
 */
export async function recordAudit({
  actor,
  action,
  entityType,
  entityId,
  before,
  after,
  sourceIp,
  cbsReference,
}) {
  try {
    await AuditTrail.create({
      actor: actor?._id || actor?.id || null,
      actorName: actor?.fullName,
      actorRole: actor?.role,
      action,
      entityType,
      entityId: entityId != null ? String(entityId) : undefined,
      before,
      after,
      sourceIp,
      cbsReference,
      at: new Date(),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[audit] failed to write audit record:', err.message);
  }
}

export default { recordAudit };
