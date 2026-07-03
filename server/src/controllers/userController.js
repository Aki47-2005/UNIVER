import { User } from '../models/User.js';
import { recordAudit } from '../services/auditService.js';
import { AUDIT_ACTIONS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/users
export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).populate('delegateTo', 'fullName role');
  res.json({ users: users.map((u) => u.toSafeJSON()) });
});

// POST /api/users  (System Administrator only) - FR-01
export const createUser = asyncHandler(async (req, res) => {
  const { employeeId, username, fullName, email, phone, department, role, password } = req.body;

  const exists = await User.findOne({ $or: [{ username: username?.toLowerCase() }, { employeeId }] });
  if (exists) return res.status(409).json({ error: 'Username or employee ID already exists' });

  const user = new User({ employeeId, username, fullName, email, phone, department, role });
  await user.setPassword(password);
  await user.save();

  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.USER_CREATE,
    entityType: 'User',
    entityId: user._id,
    after: { username: user.username, role: user.role },
    sourceIp: req.ip,
  });
  res.status(201).json({ user: user.toSafeJSON() });
});

// PATCH /api/users/:id
export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const before = { role: user.role, isActive: user.isActive };
  const { fullName, email, phone, department, role, isActive, password } = req.body;
  if (fullName !== undefined) user.fullName = fullName;
  if (email !== undefined) user.email = email;
  if (phone !== undefined) user.phone = phone;
  if (department !== undefined) user.department = department;
  if (role !== undefined) user.role = role;
  if (isActive !== undefined) user.isActive = isActive;
  if (password) await user.setPassword(password);
  await user.save();

  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.USER_UPDATE,
    entityType: 'User',
    entityId: user._id,
    before,
    after: { role: user.role, isActive: user.isActive },
    sourceIp: req.ip,
  });
  res.json({ user: user.toSafeJSON() });
});

// PUT /api/users/:id/delegation  { delegateTo, active }  (FR-16)
export const setDelegation = asyncHandler(async (req, res) => {
  const { delegateTo, active } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (active) {
    const delegate = await User.findById(delegateTo);
    if (!delegate) return res.status(400).json({ error: 'Delegate user not found' });
    user.delegateTo = delegate._id;
    user.delegationActive = true;
  } else {
    user.delegateTo = null;
    user.delegationActive = false;
  }
  await user.save();
  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.USER_UPDATE,
    entityType: 'User',
    entityId: user._id,
    after: { delegationActive: user.delegationActive, delegateTo: user.delegateTo },
    sourceIp: req.ip,
  });
  res.json({ user: user.toSafeJSON() });
});
