export const ROLE_LABELS = {
  PROCUREMENT_OFFICER: 'Procurement Officer',
  EXECUTIVE_DIRECTOR: 'Executive Director',
  CHIEF_FINANCE_OFFICER: 'Chief Finance Officer',
  MANAGING_DIRECTOR: 'Managing Director',
  SYSTEM_ADMIN: 'System Administrator',
  FINANCE_AUDIT: 'Finance & Internal Audit',
};

export const STATUS_LABELS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PENDING_ED_APPROVAL: 'Pending ED Approval',
  PENDING_CFO_APPROVAL: 'Pending CFO Approval',
  PENDING_MD_APPROVAL: 'Pending MD Approval',
  FULLY_APPROVED: 'Fully Approved',
  REJECTED: 'Rejected',
  RETURNED_FOR_CORRECTION: 'Returned for Correction',
};

export const STATUS_CLASS = {
  DRAFT: 'badge-gray',
  PENDING_ED_APPROVAL: 'badge-amber',
  PENDING_CFO_APPROVAL: 'badge-amber',
  PENDING_MD_APPROVAL: 'badge-amber',
  FULLY_APPROVED: 'badge-green',
  REJECTED: 'badge-red',
  RETURNED_FOR_CORRECTION: 'badge-orange',
};

export const APPROVER_ROLES = [
  'EXECUTIVE_DIRECTOR',
  'CHIEF_FINANCE_OFFICER',
  'MANAGING_DIRECTOR',
];

export const ALL_ROLES = Object.keys(ROLE_LABELS);

export function fmtMoney(n) {
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 2 }).format(n || 0);
}

export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString();
}
