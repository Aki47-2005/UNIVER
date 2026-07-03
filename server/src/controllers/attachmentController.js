import path from 'path';
import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { uploadRoot } from '../middleware/upload.js';
import { PR_STATUS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// POST /api/purchase-requests/:id/attachments  (multipart, field: file) - FR-09
export const addAttachment = asyncHandler(async (req, res) => {
  const pr = await PurchaseRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });
  if (String(pr.initiatedBy) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the initiator can attach documents' });
  }
  if (![PR_STATUS.DRAFT, PR_STATUS.RETURNED].includes(pr.status)) {
    return res.status(400).json({ error: 'Attachments can only be added before submission' });
  }
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  pr.attachments.push({
    originalName: req.file.originalname,
    storedName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedBy: req.user._id,
  });
  await pr.save();
  res.status(201).json({ attachments: pr.attachments });
});

// GET /api/purchase-requests/:id/attachments/:attId
export const downloadAttachment = asyncHandler(async (req, res) => {
  const pr = await PurchaseRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });
  const att = pr.attachments.id(req.params.attId);
  if (!att) return res.status(404).json({ error: 'Attachment not found' });
  res.download(path.join(uploadRoot, att.storedName), att.originalName);
});
