# ScoreKard Backend

A **Node.js + Express + TypeScript** backend for **ScoreKard**, featuring **JWT authentication (access/refresh)**, onboarding flows, profile modules, uploads, and **OTP email delivery**.

---

## Tech Stack

- **Node.js**
- **Express 5**
- **TypeScript**
- **MongoDB + Mongoose**
- **Zod** (validation)
- **JWT** (access/refresh auth)
- **Nodemailer** (SMTP OTP emails)
- **Pino** (structured logging)
- **AWS S3** (media upload / presign support)

---

## Prerequisites

- Node.js `>= 20`
- npm `>= 10`
- MongoDB (local or remote)
- AWS S3 credentials + bucket
- Gmail App Password (if using Gmail SMTP)

---

## Quick Start

1. Clone the repository
2. Install dependencies
3. Create `.env` from `.env.example`
4. Start the API (dev mode)

```bash
git clone <your-repo-url>
cd scorekard-backend
npm install
cp .env.example .env
npm run dev
```

API starts at:

- `http://localhost:4000` (or your `PORT`)
- `http://localhost:4000/health`
- `http://localhost:4000/api/v1/health`

Swagger docs:

- `http://localhost:5000/docs`
- `http://localhost:5000/api/v1/docs.json`

---

## Environment Variables

Create a `.env` in the project root:

```env
NODE_ENV=development
PORT=4000

MONGO_URI=mongodb://127.0.0.1:27017/scorekard
CORS_ORIGIN=http://localhost:3000

JWT_ACCESS_SECRET=replace_with_min_10_chars_secret
JWT_REFRESH_SECRET=replace_with_min_10_chars_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=120

AWS_ACCESS_KEY_ID=your_aws_access_key_id
AWS_SECRET_ACCESS_KEY=your_aws_secret_access_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your_s3_bucket_name
AWS_S3_PUBLIC_BASE_URL=

ADMIN_BOOTSTRAP_SECRET=change_me_admin_seed_secret

EMAIL_PROVIDER=log
EMAIL_FROM=ScoreKard <no-reply@example.com>

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_TLS_REJECT_UNAUTHORIZED=true
SMTP_DEBUG=true
SMTP_REQUIRE_VERIFY=false
```

---

## Email / OTP Configuration

`EMAIL_PROVIDER` supports:

- `log` — development fallback (no real email sent)
- `smtp` — real email delivery via SMTP

### Gmail SMTP Example

```env
EMAIL_PROVIDER=smtp
EMAIL_FROM=ScoreKard <dev.infinitisoftware@gmail.com>

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false

SMTP_USER=dev.infinitisoftware@gmail.com
SMTP_PASS=your_16_char_google_app_password_without_spaces

SMTP_TLS_REJECT_UNAUTHORIZED=true
```

Important notes:

- Use a **Google App Password** (NOT your normal Google password).
- App Password requires **2-Step Verification** enabled.
- Remove spaces from the app password before saving to `.env`.

### Legacy support

- `EMAIL_PASSWORD` is deprecated.
- If `SMTP_PASS` is missing and `EMAIL_PASSWORD` exists, fallback is used (with a warning).
- If both exist, `SMTP_PASS` is preferred.

---

## Scripts

```bash
npm run dev     # ts-node-dev (hot reload)
npm run build   # compile TypeScript to dist/
npm run start   # run compiled server from dist/
```

---

## Base Route Structure

Base API prefix: `/api/v1`

Main route groups:

| Route | Description |
|-------|-------------|
| `/auth` | Registration, login, token refresh, OTP verification |
| `/onboarding` | Post-registration onboarding flows |
| `/profiles` | Athlete, parent, coach, vendor, organization profiles |
| `/users` | User account management |
| `/admin` | Admin panel operations |
| `/uploads` | S3 presigned URL generation and media uploads |
| `/programs` | Program CRUD, search, nearby, compare |
| `/providers` | Provider listings and details |
| `/reviews` | Program and provider reviews |
| `/watchlist` | Bookmark and follow programs/providers |
| `/notifications` | User notifications |
| `/campaigns` | Marketing campaigns |
| `/sponsored-programs` | Sponsored program listings |
| `/coupons` | Coupon management |

---

## Debug Email Endpoint (Development Only)

Enabled **only** when `NODE_ENV=development`.

Endpoints:

- `GET /api/v1/_debug/email/test?to=<email>`
- `POST /api/v1/_debug/email/test?to=<email>`
- `POST /api/v1/_debug/email/test` with JSON body:

```json
{ "to": "someone@gmail.com" }
```

Example:

```bash
curl "http://localhost:4000/api/v1/_debug/email/test?to=someone@gmail.com"
```

Response includes redacted runtime info:

- `providerUsed`
- `configuredProvider`
- `smtpHost`
- `smtpPort`
- `secure`
- `user`
- `from`
- `passLength`
- `sendResult` (`sent` | `logged` | `failed`)

---

## OTP Flows Implemented

### Email Verification OTP

- register
- resend email code

### Password Reset OTP

- forgot password
- reset password

Security behavior:

- OTP stored **hashed** (`sha256`) in DB
- OTP expiry: **10 minutes**
- OTP is **never returned** in API responses
- If email send fails, OTP fields are rolled back and API returns:
  - `Email delivery failed` (`502`, `EMAIL_SEND_FAILED`)

---

## Startup Behavior for SMTP

- SMTP `verify` runs at boot when provider is `smtp`.

Development behavior:

- verify failure logs a warning
- provider falls back to `log`
- API still starts

Production behavior:

- verify failure logs an error
- if `SMTP_REQUIRE_VERIFY=true`, boot fails

---

## Project Structure (Key Paths)

```
src/
  server.ts                    # bootstrapping
  app.ts                       # express app wiring
  routes/index.ts              # API router composition
  config/
    env.ts                     # core env config
    email.ts                   # email env parsing / normalization
  shared/
    services/email/*           # email transport and senders
  modules/
    auth/                      # JWT auth, register, login, OTP
    onboarding/                # post-registration flows
    profiles/
      athlete/                 # athlete profile CRUD + follow programs
      parent/                  # parent profile CRUD + link athletes
      coach/                   # coach profiles
      vendor/                  # vendor profiles
      organization/            # organization profiles
      view/                    # public profile view
    users/                     # user account management
    admin/                     # admin operations
    uploads/                   # S3 presigned URLs
    programs/                  # program CRUD, search, nearby, compare
    providers/                 # provider listings
    reviews/                   # reviews system
    watchlist/                 # bookmark + follow (programs & providers)
    notifications/             # user notifications
    campaigns/                 # marketing campaigns
    sponsored-programs/        # sponsored program listings
    coupons/                   # coupon management
    content/                   # content management
docs/                          # project documentation
```

---

## Troubleshooting

### 1) `connect ECONNREFUSED 127.0.0.1:1025`

You are pointing to local SMTP but no local SMTP server is running.
Use Gmail SMTP config or run Mailhog / Mailpit.

### 2) Gmail `535 5.7.8 Username and Password not accepted`

- Use App Password
- Ensure account matches `SMTP_USER`
- Remove spaces from app password

### 3) `/_debug/email/test` returns 404

- Ensure `NODE_ENV=development`
- Call the correct URL: `/api/v1/_debug/email/test`

### 4) App fails at startup due env validation

Ensure required keys in `.env` are set, especially:

- `MONGO_URI`
- JWT secrets
- AWS keys / bucket / region

---

## Security Notes

- Never commit real secrets to GitHub.
- Rotate credentials immediately if exposed.
- Use your deployment platform's secret manager (not plaintext secrets in repos).
