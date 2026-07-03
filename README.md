# NAVISION — Vendor Procurement & Purchase Approval System

NAVISION is a web-based **Vendor Procurement & Purchase Approval System** for Tropical Bank
Limited. A Procurement Officer captures vendor and purchased-item details; the system
automatically computes line-item and total costs and routes each purchase request through a
fixed, sequential **Executive Director → Chief Finance Officer → Managing Director** digital
approval chain, replacing physical sign-off papers. Once fully approved, the request generates a
formal Purchase Order and posts the approved payment to the bank's Core Banking System (CBS).

> **Stack note.** The original SDLC planning document specified a Django/Python/MySQL monolith.
> This implementation delivers the same requirements on the **MERN** stack
> (**MongoDB, Express, React, Node.js**) as requested. Requirement IDs (FR-xx / NFR-xx) from the
> planning document are referenced throughout the code and in [`docs/REQUIREMENTS_TRACEABILITY.md`](docs/REQUIREMENTS_TRACEABILITY.md).

## Architecture

```
client/   React (Vite) SPA — role-aware UI, live cost engine, approval workflow
server/   Express REST API + Mongoose models + services (cost engine, workflow, CBS, MFA, audit)
          └── MongoDB (single shared database)
```

- **Presentation:** React 18 + React Router, responsive (desktop + ≥768px tablet, NFR-13).
- **API/Application:** Express with JWT auth, RBAC middleware, express-validator, Helmet, rate limiting.
- **Data:** MongoDB via Mongoose. An append-only, immutable `AuditTrail` collection (NFR-11/12).
- **Integration:** a mock CBS adapter with retry logic (FR-21, NFR-09) — swap in a real endpoint via `CBS_BASE_URL`.

## Roles (RBAC — FR-03)

| Role | Capabilities |
|------|--------------|
| Procurement Officer | Create/edit/submit purchase requests, manage vendors, track status |
| Executive Director (ED) | Approve/reject/return at stage 1 |
| Chief Finance Officer (CFO) | Approve/reject/return at stage 2 |
| Managing Director (MD) | Final authorization (stage 3) → triggers PO + CBS posting |
| System Administrator | Manage users, configure approval chain, view audit |
| Finance & Internal Audit | Read-only reports + audit trail |

## Prerequisites

- Node.js ≥ 18
- MongoDB ≥ 6 running locally (default `mongodb://127.0.0.1:27017/navision`)

## Setup

```bash
# 1. Install dependencies (root, server and client workspaces)
npm install

# 2. Configure the server environment
cp server/.env.example server/.env   # adjust MONGODB_URI / JWT_SECRET as needed

# 3. Seed demo users, vendors and the default approval chain
npm run seed

# 4. Run API (:5000) and client (:5173) together
npm run dev
```

Open http://localhost:5173.

### Demo credentials (password `Password@123` for all)

| Username | Role |
|----------|------|
| `admin` | System Administrator |
| `procurement` | Procurement Officer |
| `ed` | Executive Director |
| `cfo` | Chief Finance Officer |
| `md` | Managing Director |
| `audit` | Finance & Internal Audit |

MFA (TOTP) is available on the **Profile & MFA** page. It is not pre-enabled so the demo login is
frictionless; once enabled, login and each approval require a one-time code (NFR-05).

## Key workflows

1. **Capture** — Procurement Officer selects/creates a vendor, adds line items; the cost engine
   computes `quantity × unitPrice` per line and a live running total (FR-07/FR-08, NFR-02).
2. **Submit** — a unique reference `NAV-PO-YYYY-NNNNN` is assigned (FR-10) and the request routes
   to the ED.
3. **Approve** — ED → CFO → MD each approve/reject/return with a mandatory comment on
   reject/return (FR-14). Rejection permanently halts the chain (FR-15). The initiator can never
   approve their own request (segregation of duties, NFR-06). Approvers can be delegated (FR-16).
4. **Finalize** — final MD approval generates a Purchase Order (FR-20) and posts the payment to
   the CBS with retry + admin alerting on failure (FR-21, NFR-09).
5. **Track & report** — real-time status + full timeline (FR-17/FR-18); spend/turnaround/audit
   reports with CSV export (FR-22/FR-23); immutable audit trail (NFR-11/12).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run server + client concurrently |
| `npm run seed` | Reset & seed the database |
| `npm test` | Run the backend Jest test suite |
| `npm run test:coverage -w server` | Tests with coverage report |
| `npm run lint` | Lint server + client |
| `npm run build` | Production build of the client |

## Testing

Automated tests focus on the two modules the planning document requires ≥70% coverage on — the
**Cost Computation Engine** and the **approval-workflow** service (NFR-14):

```bash
npm run test:coverage -w server
```

Current coverage: cost engine **100%**, workflow service **~92%** (well above the 70% threshold).

## Configuration (`server/.env`)

| Var | Default | Purpose |
|-----|---------|---------|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/navision` | Database |
| `JWT_SECRET` | dev default | **Change in production** |
| `MFA_ISSUER` | `NAVISION-TBL` | TOTP issuer label |
| `CBS_BASE_URL` | `mock` | CBS integration (mock or real endpoint) |
| `CBS_MAX_RETRIES` | `3` | CBS posting retry attempts |

## Security highlights

- Passwords stored as bcrypt salted hashes (NFR-04); JWT auth; RBAC on every route.
- TOTP MFA with step-up re-verification before approvals (FR-02, NFR-05).
- Segregation of duties enforced server-side (NFR-06).
- Immutable, append-only audit log — updates/deletes blocked at the model layer (NFR-11/12).
- Helmet, CORS allow-list, request-size limits and login rate limiting.

See [`docs/REQUIREMENTS_TRACEABILITY.md`](docs/REQUIREMENTS_TRACEABILITY.md) for the full FR/NFR
→ implementation mapping.
