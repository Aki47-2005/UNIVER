# NAVISION — Requirements Traceability Matrix

Maps every functional (FR) and non-functional (NFR) requirement from the SDLC planning document
to its implementation in this MERN codebase.

## Functional Requirements

| FR | Requirement | Implementation |
|----|-------------|----------------|
| FR-01 | Admin registers users with employee ID + role | `POST /api/users` → `userController.createUser`, `models/User.js` |
| FR-02 | Auth via username/password + mandatory MFA OTP | `authController.login`, `services/mfaService.js` (TOTP) |
| FR-03 | Role-Based Access Control | `middleware/rbac.js` `requireRole`, `config/constants.js` ROLES |
| FR-04 | Create/maintain vendor master records | `vendorController`, `models/Vendor.js` |
| FR-05 | Create purchase request; select or inline-register vendor | `purchaseRequestController.createRequest` + `resolveVendor` |
| FR-06 | Add line items (description, qty, unit price) | `models/PurchaseRequest.js` `lineItemSchema` |
| FR-07 | Auto extended cost (qty × unit price) | `services/costEngine.js` `computeLineExtendedCost` |
| FR-08 | Auto cumulative total, real-time | `costEngine.computePurchaseCost`; client `NewPurchaseRequest` live `useMemo` |
| FR-09 | Attach documents (PDF/JPEG/PNG ≤10MB) | `middleware/upload.js`, `attachmentController` |
| FR-10 | Unique reference `NAV-PO-YYYY-NNNNN` | `services/referenceService.js`, `models/Counter.js` |
| FR-11 | Route submitted request to ED first | `workflowService.submitRequest` |
| FR-12 | ED approval → forward to CFO | `workflowService.computeNextState` / `decide` |
| FR-13 | CFO approval → forward to MD | `workflowService.computeNextState` / `decide` |
| FR-14 | Approve/reject/return with mandatory comment | `approvalController.decideRequest`, `workflowService.decide` |
| FR-15 | Rejection permanently halts chain + notifies initiator | `computeNextState` (REJECTED), `notifyInitiator` |
| FR-16 | Delegation of approval authority | `User.delegateTo/delegationActive`, `canActOnStage`, `userController.setDelegation` |
| FR-17 | Real-time status tracking | `PurchaseRequest.status`, client list + detail |
| FR-18 | Chronological action timeline | `PurchaseRequest.timeline`, client detail page |
| FR-19 | Automated email/SMS notifications | `services/notificationService.js` (stubbed gateway) |
| FR-20 | Auto Purchase Order on MD approval | `workflowService.finalizeApprovedRequest`, `models/PurchaseOrder.js` |
| FR-21 | Secure CBS posting after final approval | `services/cbsService.js`, `postApprovedPaymentToCBS` |
| FR-22 | Procurement reports (spend/pending/turnaround), CSV export | `reportController`, client `Reports` |
| FR-23 | Filterable audit/compliance report | `reportController.auditReport`, client `Audit` |
| FR-24 | Admin-configurable approval chain (no code changes) | `models/ApprovalChainConfig.js`, `chainController`, client `ChainConfig` |

## Non-Functional Requirements

| NFR | Category | Implementation / Notes |
|-----|----------|------------------------|
| NFR-01 | Performance | Stateless API, indexed queries; compression middleware |
| NFR-02 | Performance | Cost recomputed client-side instantly (no page reload) + server preview endpoint |
| NFR-03 | Security (TLS) | HTTPS enforced at deployment (reverse proxy); CORS allow-list; Helmet HSTS |
| NFR-04 | Security (at rest) | bcrypt salted password hashes; secrets via env; DB-level encryption at deploy |
| NFR-05 | Security (MFA) | TOTP MFA + step-up re-verification before finalizing approvals |
| NFR-06 | Segregation of duties | `assertSegregationOfDuties` — initiator cannot approve own request |
| NFR-07 | Reliability (uptime) | Stateless app supports horizontal scaling / restart |
| NFR-08 | Reliability (backup) | MongoDB backup strategy documented in runbook (ops-level) |
| NFR-09 | Reliability (CBS retry) | `cbsService.postPaymentToCBS` retry + admin alert on failure |
| NFR-10 | Scalability | Indexed schema; document model scales to required volumes |
| NFR-11 | Audit (immutable log) | `AuditTrail` append-only; actor/action/timestamp/IP/before-after |
| NFR-12 | Audit (retention/immutability) | Update & delete blocked at model layer; retention is ops policy |
| NFR-13 | Usability (responsive) | Responsive CSS, tablet breakpoint at 768px |
| NFR-14 | Maintainability (tests) | Jest suite; ≥70% coverage on cost engine (100%) + workflow (~92%); ESLint; Git |

## Use cases

The representative use cases (UC-03, UC-05, UC-08, UC-11, UC-06, UC-18) are realized by the
capture form, submit flow, approval decision endpoint, MD finalization + PO/CBS posting, the
tracking detail page, and the CBS adapter respectively.
