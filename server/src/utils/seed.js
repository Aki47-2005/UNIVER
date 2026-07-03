import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Vendor } from '../models/Vendor.js';
import { ApprovalChainConfig } from '../models/ApprovalChainConfig.js';
import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Counter } from '../models/Counter.js';
import { ROLES } from '../config/constants.js';

const DEFAULT_PASSWORD = 'Password@123';

const USERS = [
  { employeeId: 'EMP-ADMIN', username: 'admin', fullName: 'System Administrator', email: 'admin@tropicalbank.co.ug', role: ROLES.SYSTEM_ADMIN, department: 'IT' },
  { employeeId: 'EMP-PO01', username: 'procurement', fullName: 'Patricia Officer', email: 'po@tropicalbank.co.ug', role: ROLES.PROCUREMENT_OFFICER, department: 'Procurement' },
  { employeeId: 'EMP-ED01', username: 'ed', fullName: 'Edwin Director', email: 'ed@tropicalbank.co.ug', role: ROLES.EXECUTIVE_DIRECTOR, department: 'Executive' },
  { employeeId: 'EMP-CFO1', username: 'cfo', fullName: 'Cynthia Finance', email: 'cfo@tropicalbank.co.ug', role: ROLES.CHIEF_FINANCE_OFFICER, department: 'Finance' },
  { employeeId: 'EMP-MD01', username: 'md', fullName: 'Morgan Managing', email: 'md@tropicalbank.co.ug', role: ROLES.MANAGING_DIRECTOR, department: 'Executive' },
  { employeeId: 'EMP-AUD1', username: 'audit', fullName: 'Aaron Auditor', email: 'audit@tropicalbank.co.ug', role: ROLES.FINANCE_AUDIT, department: 'Internal Audit' },
];

const VENDORS = [
  { name: 'Nile Office Supplies Ltd', contactPerson: 'James Okello', email: 'sales@nileoffice.co.ug', phone: '+256700111222', taxId: 'TIN-1000123', bankAccountRef: 'ACCT-NILE-0001', address: 'Plot 12, Kampala Road' },
  { name: 'Victoria IT Solutions', contactPerson: 'Grace Nakato', email: 'info@victoriait.co.ug', phone: '+256700333444', taxId: 'TIN-1000456', bankAccountRef: 'ACCT-VICT-0002', address: 'Ntinda Complex' },
  { name: 'Pearl Furniture & Fittings', contactPerson: 'Samuel Ochieng', email: 'orders@pearlfurniture.co.ug', phone: '+256700555666', taxId: 'TIN-1000789', bankAccountRef: 'ACCT-PEARL-0003', address: 'Industrial Area' },
];

async function run() {
  await connectDB();
  // eslint-disable-next-line no-console
  console.log('[seed] clearing existing collections...');
  await Promise.all([
    User.deleteMany({}),
    Vendor.deleteMany({}),
    ApprovalChainConfig.deleteMany({}),
    PurchaseRequest.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    Counter.deleteMany({}),
  ]);
  // Audit trail is immutable; drop the raw collection for a clean seed.
  await mongoose.connection.collection('audittrails').deleteMany({}).catch(() => {});

  const createdUsers = {};
  for (const u of USERS) {
    const user = new User(u);
    await user.setPassword(DEFAULT_PASSWORD);
    await user.save();
    createdUsers[u.role] = user;
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] created ${USERS.length} users`);

  const admin = createdUsers[ROLES.SYSTEM_ADMIN];
  const vendors = [];
  for (const v of VENDORS) {
    vendors.push(await Vendor.create({ ...v, createdBy: admin._id }));
  }
  // eslint-disable-next-line no-console
  console.log(`[seed] created ${vendors.length} vendors`);

  await ApprovalChainConfig.create({ key: 'default' });

  // eslint-disable-next-line no-console
  console.log('\n[seed] done. Login credentials (password for all): ' + DEFAULT_PASSWORD);
  USERS.forEach((u) => console.log(`  ${u.role.padEnd(22)} username: ${u.username}`));
  console.log('\nMFA is available via the profile page but not enabled by default for demo login.');

  await disconnectDB();
  process.exit(0);
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[seed] failed:', err);
  process.exit(1);
});
