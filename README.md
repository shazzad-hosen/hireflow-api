# 🚀 HireFlow – Job Application Tracker API

## Production-Ready Job Application Tracker Backend

HireFlow is a secure and scalable backend API for managing job applications.
It is built with **Node.js, Express 5, and MongoDB (Mongoose 9)**, featuring production-grade authentication, multi-device session handling, and structured application workflows.

This project demonstrates strong backend architecture, security practices, and real-world SaaS design patterns.

## 🧠 Why This Project?

Most portfolio projects stop at CRUD.

HireFlow goes further by implementing:

- Atomic, rotating JWT refresh tokens (each token is single-use)
- Hashed refresh token storage
- Multi-device session management
- Session revocation
- TTL-based automatic token cleanup
- Strict request validation and query safety
- Production-ready CORS, cookies, and rate limiting
- Clean service-layer architecture

This reflects real-world backend engineering standards.

## 🏗 Architecture Overview

```
Client
  │
  ├── Access Token (Authorization Header)
  └── Refresh Token (HTTP-only Cookie)
           │
           ▼
Express API
  ├── Controllers (HTTP layer)
  ├── Services (Business Logic)
  ├── Middlewares (Auth, Validation, Errors)
  ├── Models (Mongoose Schemas & Indexes)
  ├── Events / Listeners (Status History)
  └── Utilities
           │
           ▼
MongoDB (Atlas or local)
```

## 🔐 Authentication System

### ✔ Access + Refresh Token Strategy

- Configurable-expiry Access Tokens sent in `Authorization: Bearer <token>`
- Rotating Refresh Tokens stored in HTTP-only cookies
- One-time refresh tokens — rotation atomically consumes the old token before issuing a new pair
- Replayed, revoked, or expired refresh tokens are rejected (`403`)

### ✔ Security Enhancements

- SHA-256 hashed refresh tokens in the database
- TTL index on refresh-token `expiresAt` for automatic cleanup
- Multi-device session support with user agent and IP metadata
- Session listing exposes metadata only (token hashes are never returned)
- Session revocation is scoped to the owning user
- Logout authenticates from the refresh cookie, so it works even when the access token has expired
- `helmet` security headers, exact-origin CORS allowlist with credentials, and startup environment validation
- JSON body requests are capped at `100kb`
- Rate limiting on auth, session, and application routes

### ✔ Refresh Token Behavior

- `POST /api/auth/refresh` reads the `refreshToken` cookie and rotates it.
- The old refresh token is deleted before the replacement is created; concurrent attempts with the same token receive `403` except for the single winner.
- Refresh responses return `accessToken` at the top level:
  `{ "success": true, "accessToken": "..." }`
- Missing/invalid refresh tokens return `401`; replayed or revoked sessions return `403`.

## 🌟 Features

### 🔐 Auth & Sessions

- User Registration & Login
- Refresh Token Rotation (atomic, replay-safe)
- Multi-device Login Support
- View Active Sessions
- Revoke a Specific Session
- Secure Logout (per device)

### 📂 Application Management

- Create, Read, Update, and Soft-Delete Applications
- Status-based Workflow: Applied, Interview, Offer, Accepted, Rejected, Withdrawn
- Filtering, Search, Sorting, and Pagination
- Status Change History
- Applications Analytics Endpoint

### 🛡 Infrastructure

- Consistent JSON response envelope and production-grade error handling
- Modular architecture (controllers, services, middlewares, validations)
- Rate limiting per client IP
- Environment-based configuration validated at startup
- MongoDB Atlas integration
- Soft delete (`isDeleted`) — deleted applications are excluded from reads, lists, analytics, and unique active slots

### 🏗 Tech Stack

- **Runtime/Backend:** Node.js + Express 5
- **Database:** MongoDB + Mongoose 9
- **Authentication:** JWT (access + refresh tokens)
- **Validation:** Joi
- **Security:** HTTP-only cookies, hashed refresh tokens, Helmet, rate limiting, CORS allowlist
- **Configuration:** dotenv with fail-fast startup validation

### 🗄 Database Optimization & Indexing

HireFlow implements optimized MongoDB indexing for performance and data integrity.

**Performance Indexes**

- Compound index on `{ user, status }` for fast status filtering
- Compound index on `{ user, createdAt }` for sorted queries
- Compound index on `{ user, appliedAt }` for timeline-based sorting
- Compound index on `{ application, createdAt }` for ordered status history
- Index on `{ expiresAt: 1 }` with `expireAfterSeconds: 0` (TTL) for refresh-token cleanup

**Data Integrity Indexes**

- Unique index on `User.email`
- Unique index on `RefreshToken.token` (SHA-256 hash)
- Unique partial index on `{ user, companyName, jobTitle }` where `isActive: true` — prevents duplicate active applications for the same user/company/role while allowing new applications after rejection, withdrawal, or deletion

These ensure efficient queries and safe concurrent behavior in a multi-tenant environment.

## 📁 Project Structure

```
hireflow-api/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── events/
│   ├── listeners/        # Writes status-change history asynchronously
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── validations/
│   └── app.js
├── server.js
├── package.json
└── README.md
```

Separation of concerns is strictly maintained:

- **Controllers** → Handle the HTTP layer only
- **Services** → Contain business logic and status rules
- **Middlewares** → Authentication, Joi validation, rate limiting, and error handling
- **Models** → Database schema definitions, indexes, soft-delete filters, and invariants
- **Events / Listeners** → Async status-history writes (`application.statusChanged`)
- **Validations** → Joi request schemas

### 🔑 Environment Variables

> Create a `.env` file in the project root:

```env
PORT=3000
NODE_ENV=development
MONGO_DB_URL=your_mongodb_connection_string
ACCESS_TOKEN_SECRET=your_access_secret
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_SECRET=your_refresh_secret
REFRESH_TOKEN_EXPIRY=7d
CLIENT_URL=http://localhost:5173
```

| Variable | Required | Notes |
| --- | --- | --- |
| `PORT` | Yes | Positive integer |
| `NODE_ENV` | No | Defaults to `development`; `production` enables secure cookies and `trust proxy = 1` |
| `MONGO_DB_URL` | Yes | MongoDB connection string (local or Atlas) |
| `ACCESS_TOKEN_SECRET` | Yes | Secret used to sign access tokens |
| `ACCESS_TOKEN_EXPIRY` | Yes | Strict format `<number><s\|m\|h\|d>`, e.g. `15m`, `1h`, `7d` |
| `REFRESH_TOKEN_SECRET` | Yes | Secret used to sign refresh tokens |
| `REFRESH_TOKEN_EXPIRY` | Yes | Strict format `<number><s\|m\|h\|d>`, e.g. `7d` |
| `CLIENT_URL` | In production; recommended in development | Exact frontend origin allowed by CORS; comma-separated origins allowed; trailing slashes normalized |

- Missing required variables or invalid values (e.g. malformed expiry such as `15minutes`) stop the server at startup with a clear error.
- In development, refresh cookies use `SameSite=Lax` without `Secure`, so local `http://localhost` works.
- In production (`NODE_ENV=production`), refresh cookies are set with `HttpOnly; Secure; SameSite=None`, CORS allows configured origins with credentials, and the app trusts one reverse-proxy hop (`trust proxy = 1`).
- The frontend must send requests with credentials (`credentials: "include"` / `withCredentials: true`).
- Set `CLIENT_URL` in development too (for example `http://localhost:5173`); otherwise browser requests from the frontend receive no CORS allow-origin header.

### 📦 Installation

```bash
git clone https://github.com/shazzad-hosen/hireflow-api.git
cd hireflow-api/
npm install
```

#### Run locally:

```bash
npm run dev
```

#### Production:

```bash
npm start
```

## 📡 API Endpoints

Base URL (local): `http://localhost:3000`

### Conventions

- Protected routes require `Authorization: Bearer <accessToken>`.
- Refresh tokens travel in the HTTP-only `refreshToken` cookie; clients must send credentials with requests.
- Request bodies must be JSON (`Content-Type: application/json`), are limited to `100kb`, and reject unknown fields.
- Malformed JSON returns `400`; oversized bodies return `413`.
- Standard response envelope:
  - Success: `{ "success": true, "message"?: "...", "data"?: ..., ... }`
  - Error: `{ "success": false, "message": "..." }`
- List responses include pagination fields: `{ success, total, page, pages, data }`.
- Status history responses include `{ success, results, data }`.

### Auth Routes

| **Method** | **Endpoint** | **Description** |
| --- | --- | --- |
| **POST** | `/api/auth/register` | Register user + create session; sets refresh cookie and returns `accessToken` + `user` |
| **POST** | `/api/auth/login` | Login + create session; sets refresh cookie and returns `accessToken` + `user` |
| **POST** | `/api/auth/refresh` | Rotate refresh cookie and return a new `accessToken` |
| **POST** | `/api/auth/logout` | Revoke the session from the refresh cookie and clear the cookie (works with an expired access token) |
| **GET** | `/api/auth/sessions` | List active sessions for the current user (metadata only) |
| **DELETE** | `/api/auth/sessions/:id` | Revoke a specific session owned by the user |

### Application Routes (Protected)

| **Method** | **Endpoint** | **Description** |
| --- | --- | --- |
| **POST** | `/api/applications` | Create application (always starts as `APPLIED`) |
| **GET** | `/api/applications` | List applications with filters, sorting, and pagination |
| **GET** | `/api/applications/analytics` | Application counts and conversion metrics |
| **GET** | `/api/applications/:id` | Get a single application |
| **PATCH** | `/api/applications/:id` | Partial update and/or status transition |
| **DELETE** | `/api/applications/:id` | Soft delete application (hidden from reads/lists/analytics; frees active slot) |
| **GET** | `/api/applications/:id/history` | Status change history for an application |

> `GET /api/applications/analytics` is registered before `/:id` so it is not treated as an application id.

### Application Query Parameters

`GET /api/applications` supports:

| Parameter | Description |
| --- | --- |
| `status` | Exact status filter; invalid status returns `400` |
| `company` | Case-insensitive partial match on `companyName` (regex-escaped) |
| `search` | Case-insensitive partial match on `companyName` or `jobTitle` (regex-escaped) |
| `startDate` | Inclusive lower bound on `appliedAt` (date string) |
| `endDate` | Inclusive upper bound on `appliedAt`; must be on/after `startDate` |
| `page` | Page number, default `1` |
| `limit` | Items per page, default `10`, clamped to `1–100` |
| `sortBy` | One of `createdAt`, `appliedAt`, `companyName`, `status`; default `createdAt` |
| `order` | `asc` or `desc`; default `desc` |

Invalid dates, invalid statuses, or repeated/array query parameters return `400`. Unknown sort fields fall back safely to `createdAt`.

### Application Fields & Validation

| Field | Rules |
| --- | --- |
| `companyName` | Required on create; trimmed; 2–100 characters |
| `jobTitle` | Required on create; trimmed; 2–100 characters |
| `location` | Optional; trimmed; max 100 characters |
| `jobLink` | Optional; must be a valid `http://` or `https://` URL |
| `salaryRange` | Optional; `{ min >= 0, max >= min, currency: 3 letters (uppercased) }` |
| `appliedAt` | Optional date; defaults to now on create |
| `interviews` | Optional array; each item supports `round`, `scheduledAt`, `type` (`HR`, `TECHNICAL`, `MANAGERIAL`, `OTHER`), and `notes` (max 2000) |
| `notes` | Optional; trimmed; max 3000 characters |
| `status` | Create: only `APPLIED` is allowed. Update: must follow the status machine |
| `rejectionReason` | Forbidden on create; required when transitioning to `REJECTED`; max 1000 characters |
| `offerDetails` | Forbidden on create; required with a `salary >= 0` for `OFFER`/`ACCEPTED`; supports `currency`, `joiningDate`, `notes` (max 2000) |

- `PATCH` requires at least one field; unknown fields are rejected (`400`).
- Nested `salaryRange` and `offerDetails` objects are merged with existing values.
- **Known limitation:** optional fields cannot currently be cleared with `null` or empty string because Joi validation rejects those values and nested objects merge.
- `offerDetails` is cleared automatically when leaving the `OFFER`/`ACCEPTED` stages.

### Analytics Response

`GET /api/applications/analytics` returns:

```json
{
  "success": true,
  "data": {
    "total": 12,
    "active": 9,
    "rejected": 2,
    "byStatus": {
      "APPLIED": 4,
      "INTERVIEW": 3,
      "OFFER": 1,
      "ACCEPTED": 1,
      "REJECTED": 2,
      "WITHDRAWN": 1
    },
    "monthlyApplications": [
      { "_id": { "year": 2026, "month": 12 }, "count": 4 }
    ],
    "metrics": {
      "interviewRate": 25,
      "offerRate": 16.67,
      "acceptanceRate": 50,
      "rejectionRate": 16.67
    }
  }
}
```

- `active = total - rejected - withdrawn`
- `acceptanceRate = ACCEPTED / (OFFER + ACCEPTED)`
- Rates are percentages rounded to 2 decimal places.
- Deleted applications are excluded from all analytics.

### 🌐 Live API (Test)

Base URL: `https://hireflow-api-qwvn.onrender.com`

> ⚠️ This is a **test environment**.  
> Data may be reset at any time.

#### Example: Register

```http
POST https://hireflow-api-qwvn.onrender.com/api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "johndoe@example.com",
  "password": "Password123"
}
```

#### Example: Create Application

```http
POST http://localhost:3000/api/applications
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "companyName": "Acme Inc.",
  "jobTitle": "Frontend Engineer",
  "location": "Remote",
  "jobLink": "https://acme.example/jobs/1",
  "salaryRange": {
    "min": 80000,
    "max": 120000,
    "currency": "USD"
  },
  "notes": "Referred by a teammate"
}
```

#### Example: Status Transition

```http
PATCH http://localhost:3000/api/applications/<applicationId>
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "status": "REJECTED",
  "rejectionReason": "Position filled"
}
```

## 🚀 Deployment

This API is deployment-ready for:

- Render
- Railway
- Fly.io

Production configuration includes:

- Secure cookies (`HttpOnly; Secure; SameSite=None`) and exact-origin CORS with credentials
- Trusted reverse proxy (`trust proxy = 1`) for correct client IPs and rate limiting
- Environment-based secrets validated at startup (missing/invalid values fail fast)
- Rate limiting on auth, sessions, and application routes
- MongoDB Atlas integration

### Rate Limits

Limits are applied per client IP (using the trusted client IP in production):

| Scope | Limit |
| --- | --- |
| Registration | 5 per hour |
| Login | 7 per 15 minutes |
| Refresh | 30 per 15 minutes |
| API routes (applications, sessions, logout) | 100 per 15 minutes |

Exceeded limits return `429` with `{ "success": false, "message": "..." }` and standard rate-limit headers.

### Application Statuses

`APPLIED → INTERVIEW → OFFER → ACCEPTED` with `REJECTED` from `APPLIED`/`INTERVIEW` and `WITHDRAWN` from `APPLIED`/`INTERVIEW`/`OFFER`.

- New applications are always created as `APPLIED`.
- `ACCEPTED`, `REJECTED`, and `WITHDRAWN` are terminal states.
- `REJECTED` and `WITHDRAWN` free the user's unique company + job title slot; soft-deleted applications do too.
- One active application is allowed per `user + companyName + jobTitle` (exact match after trimming; duplicate active applications return `400`).
- `OFFER` and `ACCEPTED` require `offerDetails` with a salary (`0` is allowed).
- Rejecting an application requires `rejectionReason`.
- Status changes are recorded in the application's history; content-only updates are not.
- Analytics computes `acceptanceRate` as `ACCEPTED / (OFFER + ACCEPTED)`, and `active` excludes `REJECTED` and `WITHDRAWN`.
- Invalid transitions return `400` with a clear message (for example, `Invalid transition: APPLIED to OFFER`).

## 📈 What This Project Demonstrates

- Real-world authentication architecture
- Clean service-based backend structure
- Security-first development
- Scalable session handling
- Consistent validation and API error handling
- SaaS-style backend design

## 👨‍💻 Author

### Shazzad Hosen

Backend Developer

Focused on secure and scalable API architecture.
