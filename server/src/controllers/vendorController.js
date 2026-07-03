import { Vendor } from '../models/Vendor.js';
import { recordAudit } from '../services/auditService.js';
import { AUDIT_ACTIONS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/vendors
export const listVendors = asyncHandler(async (req, res) => {
  const q = req.query.q ? { name: new RegExp(req.query.q, 'i') } : {};
  const vendors = await Vendor.find(q).sort({ name: 1 });
  res.json({ vendors });
});

// GET /api/vendors/:id
export const getVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ error: 'Vendor not found' });
  res.json({ vendor });
});

// POST /api/vendors  (FR-04)
export const createVendor = asyncHandler(async (req, res) => {
  const { name, contactPerson, email, phone, address, taxId, bankAccountRef } = req.body;
  const vendor = await Vendor.create({
    name,
    contactPerson,
    email,
    phone,
    address,
    taxId,
    bankAccountRef,
    createdBy: req.user._id,
  });
  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.VENDOR_CREATE,
    entityType: 'Vendor',
    entityId: vendor._id,
    after: { name: vendor.name },
    sourceIp: req.ip,
  });
  res.status(201).json({ vendor });
});

// PATCH /api/vendors/:id
export const updateVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ error: 'Vendor not found' });
  const before = vendor.toObject();
  const fields = ['name', 'contactPerson', 'email', 'phone', 'address', 'taxId', 'bankAccountRef', 'isActive'];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) vendor[f] = req.body[f];
  });
  await vendor.save();
  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.VENDOR_UPDATE,
    entityType: 'Vendor',
    entityId: vendor._id,
    before: { name: before.name },
    after: { name: vendor.name },
    sourceIp: req.ip,
  });
  res.json({ vendor });
});
