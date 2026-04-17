# Scorekard 360° — Backend (`scordcard-api`) Complete Flow

> Read this before touching any backend code. It explains **what the project is**, **how a request flows through it**, and **how every module connects**. Companion to `README.md` and the root `CLAUDE.md`.

---

## 1. The Main Idea (One Paragraph)

Scorekard 360° is a **sports-community marketplace + review platform**. It connects **parents, athletes, coaches, organizations, and vendors/sponsors** around **programs** (leagues, camps, clinics) and **service providers** (trainers, facilities).

- **Parents & athletes** discover, compare, follow, and review programs/providers.
- **Coaches & organizations** run the programs and respond to reviews.
- **Vendors (sponsors)** buy visibility via **campaigns**, sponsor specific **programs**, and publish **coupons** redeemable by users.
- **Admins** moderate everything: verify KYC docs, approve/reject vendor campaigns, curate sports/age-group taxonomy, moderate reviews and content (blogs/FAQs), and manage users.

This backend is the **single REST API (`/api/v1`)** powering three frontends: the public/user app, the **Sponsor Portal** (`scorekart360-main`), and the **Admin Panel** (`scorekard-360_adminpanel`).

---

## 2. Tech Snapshot

| Layer | Choice |
|-------|--------|
| Runtime | Node.js ≥20, Express 5, TypeScript (strict) |
| DB | MongoDB + Mongoose (single `users` collection with **discriminators** per role) |
| Auth | JWT access (15m) + refresh (30d), bcryptjs, cookie-parser |
| Validation | Zod v4 (per-route schemas) |
| Storage | AWS S3 via **presigned URLs** (client uploads directly; API never streams files) |
| Email | Nodemailer (SMTP) with `log` fallback for dev; OTP stored **hashed** (sha256), 10-min expiry |
| Security | Helmet + express-rate-limit + CORS whitelist |
| Logs | Pino structured logs (method, url, status, durationMs per request) |
| Docs | Swagger UI at `/docs` (dev/staging only, optional basic auth) |
| Deploy | Vercel (serverless-friendly: single Mongo connection memoized via `connectMongoOnce`) |

---

## 3. Boot Sequence

```
server.ts
  └─ createApp()  (app.ts)
       ├─ helmet, cors(whitelist), cookieParser, express.json(2mb)
       ├─ request logger (pino, duration timing)
       ├─ connectMongoOnce() middleware  ← lazy, once per cold start
       ├─ GET /            → "OK"
       ├─ /health + /api/v1/health
       ├─ /docs  (if SWAGGER_ENABLED)
       ├─ /api/v1 → apiRateLimiter → routes/index.ts
       ├─ 404 handler
       └─ errorMiddleware (normalizes to { success:false, message, errors })
```

`routes/index.ts` mounts every domain router under `/api/v1`:
`auth · onboarding · profiles · users · admin · uploads · programs · providers · reviews · watchlist · notifications · campaigns · sponsored-programs · coupons` (plus `/_debug/email` in dev).

---

## 4. Module Blueprint

Every feature module lives under `src/modules/<name>/` and follows the same layering:

```
*.routes.ts      → binds URL + middleware chain
*.controller.ts  → thin HTTP adapter (parses req, returns res.json)
*.service.ts     → business logic, talks to models and other services
*.model.ts       → Mongoose schema + model
*.validators.ts  → Zod schemas used by validate(...) middleware
*.types.ts       → shared TS types
*.docs.ts        → Swagger JSDoc fragments
index.ts         → re-exports router
```

**Golden rule:** controllers never touch the DB directly; services never touch `req`/`res`.

---

## 5. Cross-Cutting Middleware

Located in `src/middlewares/`:

| Middleware | Purpose |
|------------|---------|
| `requireAuth` | Verifies Bearer JWT, loads user, attaches `req.user` |
| `attachUserIfPresent` | Silently attaches user on public routes (e.g. `/programs/:id`) |
| `requireRole('admin' | 'vendor' | …)` | RBAC — 403 on mismatch |
| `validate(zodSchema)` | Validates `req.body` / `req.query` / `req.params` |
| `apiRateLimiter` | Global token bucket on `/api/v1` |
| `errorMiddleware` | Converts thrown errors → uniform JSON shape + status code |
| `swaggerBasicAuth` | Gates `/docs` behind `SWAGGER_PASSWORD` when set |

---

## 6. The User Model (Heart of the System)

Single `users` collection with **Mongoose discriminators** per role. One email = one user = one role.

```
users (base)
 ├─ parent        → parent.{fullName, interests, linkedAthletes[], verification}
 ├─ athlete       → athlete.{fullName, dob, sport, privacy, linkedParent, invited}
 ├─ coach         → coach.{fullName, sports[], certifications[], experienceYears}
 ├─ organization  → organization.{…}
 ├─ vendor        → vendor.{businessName, contactNumber, sport, verification}
 └─ admin         → admin.{permissions[]}
```

Base user fields: `email, role, passwordHash, refreshTokenHash, emailVerification{codeHash, expiresAt, verifiedAt}, passwordReset{…}, deletedAt`.

**Athlete-parent linkage** is bidirectional: parents invite athletes (email or create-on-behalf); athletes accept via `/auth/accept-invite`.

---

## 7. Auth Flow (the Security Backbone)

```
Register  POST /auth/register
   ├─ Zod validate
   ├─ hash password (bcrypt 12)
   ├─ create user with role-specific discriminator
   ├─ generate 6-digit OTP → store sha256(OTP) + 10m TTL
   ├─ send email (or log)  ── on email fail: rollback OTP fields, return 502
   └─ 201 { userId }

Verify Email  POST /auth/verify-email
   ├─ find user by email, compare sha256(code) with stored hash
   ├─ check expiry, mark verifiedAt, clear hash
   └─ 200 { ok: true }

Login  POST /auth/login
   ├─ find user + bcrypt compare
   ├─ reject if !emailVerification.verifiedAt or suspended
   ├─ sign access (15m) + refresh (30d)
   ├─ store sha256(refresh) on user.refreshTokenHash  ── enables revocation
   └─ 200 { user, tokens: { accessToken, refreshToken } }

Refresh  POST /auth/refresh
   ├─ verify refresh JWT
   ├─ compare sha256 with stored hash (rotation possible)
   └─ 200 { tokens }

Forgot / Reset Password
   same OTP pattern as email verify, different field (passwordReset)

Logout  POST /auth/logout   (JWT)
   └─ null out refreshTokenHash → refresh tokens become invalid

Accept Invite  POST /auth/accept-invite
   └─ converts an invited athlete stub into an active user
```

Frontend side: axios interceptor stores `{ tokens, user }` in `localStorage`, retries on 401 via `/auth/refresh`, wipes on refresh failure.

---

## 8. File Upload Flow (presign pattern)

The API **never proxies bytes**. Client → S3 directly.

```
1. POST /uploads/presign   { fileName, contentType, folder? }
2. API → S3.createPresignedPost / signed PUT URL
3. Responds { uploadUrl, key, publicUrl }
4. Client PUT {uploadUrl}  body=File  (Content-Type MUST match)
5. Client saves `key` (NOT full URL) to its model via the normal REST endpoint
6. To read: `mediaUrl.ts` utils build either a public URL or signed GET from the `key`
```

Signup-time uploads (before user exists) use the unauthenticated variant: `/auth/signup-upload/presign`.

---

## 9. Domain Flows

### 9.1 Programs & Providers
- Owners = coaches / organizations.
- CRUD + `publish / unpublish` (draft/published status).
- Public discovery: `GET /programs/search` (filter by sport/age/region/q), `GET /programs/nearby` (GeoJSON `2dsphere` index on `location`), `GET /programs/compare?ids=`.
- Users can `follow` programs/providers (watchlist system, see 9.3).
- Aggregate `ratingAgg { count, sum, avg }` is updated whenever a review is approved/edited/deleted.

### 9.2 Reviews (moderated)
- Author roles: parent | athlete (coaches respond, not author).
- `POST /reviews` { targetType: 'program'|'provider', targetId, overallRating, … } → status `pending` (configurable).
- Coach/owner reply via `POST /reviews/:id/coach-response`.
- Admin moderation queue at `/admin/reviews/moderation-queue` with approve/reject/flag; rating aggregates recomputed on state change.

### 9.3 Watchlist & Follow
- One collection `watchlists`, differentiated by `kind: watchlist | follow`.
- Endpoints: `POST /watchlist/toggle`, `GET /watchlist/following`, `GET /watchlist/compare`, plus explicit follow/unfollow/bookmark/unbookmark.

### 9.4 Notifications
- `notifications` collection: `{ userId, type, title, message, entityType, entityId, isRead }`.
- Created via shared helpers (e.g. `createNotificationForAdmins`, `notifyVendor`) from services — never from the frontend.
- Endpoints: list, unread count, mark one/all read, delete one/all.
- Frontend bells poll `/notifications/unread-count` every 30s.

### 9.5 Vendor Campaigns (end-to-end flow)
The most cross-cutting flow. Admin panel's `/sponsors` tab `Vendor Campaigns` mirrors this.

```
[Vendor side: /api/v1/campaigns, role=vendor]
  1. Vendor uploads banner   → /uploads/presign → S3 PUT
  2. POST /campaigns { heading, link, sport, region, bannerKey }
     → Campaign { status: 'pending', ownerId: vendor._id }
  3. service calls createNotificationForAdmins(…)
  4. Editing an existing campaign resets status → 'pending' and re-notifies admins

[Admin side: /api/v1/admin/campaigns, role=admin]
  5. GET /admin/campaigns?status=pending&...   (vendor info populated)
  6. PATCH /admin/campaigns/:id/approve  { notes? }
        → status='active', reviewedBy, reviewedAt
        → notifyVendor('approved')
     OR
     PATCH /admin/campaigns/:id/reject   { notes? }
        → status='rejected', reviewNotes, reviewedBy/At
        → notifyVendor('rejected', notes)

[Public side]
  7. Rendered on user app; POST /campaigns/:id/click increments clicks (public, idempotent per session).
```

### 9.6 Sponsored Programs (vendor → program)
- Vendor browses published programs: `GET /sponsored-programs/catalog?q=…` (debounced search, already-sponsored/pending rows disabled).
- Bulk submit: `POST /sponsored-programs { programIds: [] }` returns `{ createdCount, resubmittedCount, unchangedCount }` (re-requesting a `rejected` sponsorship resets it to `pending`).
- Admin moderation happens via the sponsors workspace.

### 9.7 Coupons
- Vendor-owned. Code normalized uppercase, validated `[A-Z0-9_-]`, length 3–40. Duplicate → 409. Description auto-filled server-side from `vendor.businessName` if blank.

### 9.8 Admin
- `/admin/dashboard` — aggregated stats for dashboard charts.
- `/admin/users` — list/detail/suspend/unsuspend/change-role.
- `/admin/documents-verify` — KYC queue (vendor + coach docs, parent ID, etc.).
- `/admin/sports-categories/{sports,age-groups}` — taxonomy CRUD (normalizedName uniqueness).
- `/admin/program-owners`, `/admin/coaches`, `/admin/service-providers` — directory endpoints.
- `/admin/sponsors` — admin-created Sponsor records (distinct from vendor Campaigns).
- `/admin/content/{blogs,faqs,flagged}` — content moderation.
- `/admin/bootstrap` — create first admin using `ADMIN_BOOTSTRAP_SECRET` (also available via `npm run create:admin`).

---

## 10. Request Lifecycle (Worked Example)

`PATCH /api/v1/admin/campaigns/abc123/approve`  with `Authorization: Bearer <access>` and `{ notes: "Looks good" }`.

```
helmet → cors → cookieParser → json
 → request logger starts timer
 → connectMongoOnce (reuses memoized connection on warm lambda)
 → apiRateLimiter (sliding window)
 → /admin router
   → requireAuth (verifies JWT, loads user)
   → requireRole('admin')
 → /admin/campaigns router
   → validate(approveCampaignSchema)      (params.id + body.notes optional)
   → admin-campaigns.controller.approve
       → admin-campaigns.service.approve(id, admin._id, notes)
            ├─ Campaign.findByIdAndUpdate({status:'active', reviewedBy, reviewedAt}, {new:true})
            ├─ notifyVendor(campaign.ownerId, 'campaign_approved', …)
            └─ return fresh doc with vendor populated
       ← { success:true, data:{ campaign } }
 → response logged (method, url, 200, durationMs)
```

Any thrown `AppError(status, code, message)` is caught by `errorMiddleware` and serialized as:
```json
{ "success": false, "message": "...", "errors": [...] }
```

---

## 11. Conventions You MUST Respect

1. **Module layering:** `routes → controller → service → model`. Never skip layers.
2. **Zod at the edge:** every mutating endpoint validates via `validate(...)`.
3. **Store S3 `key` only**, never the full URL — build URLs with `mediaUrl.ts`.
4. **Soft deletes:** set `deletedAt`; never `Model.deleteOne` unless intentional hard delete.
5. **Discriminators:** query role-specific users via `User.discriminators.vendor.find(...)` or `User.find({ role: 'vendor' })`; don't duplicate collections.
6. **Notifications are server-side:** always call the notification helper from the service that caused the event.
7. **No DB mocking in tests** — use a real MongoDB (see `tests/`).
8. **Don't bypass `requireAuth` + `requireRole`** on admin routes.
9. **Env validation is strict** (`config/env.ts`) — missing/invalid vars fail boot. Add new vars there before using them.
10. **Response shape** is invariant: `{ success, data }` or `{ success:false, message, errors }`.

---

## 12. What Each Frontend Consumes

| Frontend | Primary surface |
|----------|-----------------|
| `scorekart360-main` (Sponsor Portal, JS) | `/auth/*`, `/users/me`, `/profiles/vendor/*`, `/uploads/*`, `/campaigns/*`, `/coupons/*`, `/sponsored-programs/*`, `/notifications/*` |
| `scorekard-360_adminpanel` (Admin Panel, TS) | `/auth/*`, `/users/me`, `/admin/*` (users, sponsors, campaigns, sports-categories, content, documents-verify, dashboard), `/notifications/*`, `/uploads/*` |
| User app (separate repo) | Public read of `/programs`, `/providers`, `/reviews`, plus `/watchlist/*`, `/notifications/*`, `/auth/*` for parents/athletes |

---

## 13. Before You Change Anything

1. Locate the module folder → read its `routes.ts` + `service.ts`.
2. If adding a field → update `model.ts`, `validators.ts`, `types.ts`, `docs.ts` together.
3. If adding an endpoint → wire `routes.ts`, add Zod schema, add Swagger JSDoc in `docs.ts`, then write the service.
4. If touching auth/role checks → trace every existing caller (admin panel + sponsor portal) before changing the response shape.
5. Run the real DB tests (`tests/`) — no mocks allowed.
6. Update `CLAUDE.md` if the public route list or response shape changes.

---

_Last reviewed: 2026-04-17. Sources of truth: `scordcard-api/README.md`, `scordcard-api/src/**`, project root `CLAUDE.md`._
