# Gmail + Nodemailer Setup

Use this when `EMAIL_PROVIDER=smtp` and SMTP host is Gmail.

## Required env

```env
EMAIL_PROVIDER=smtp
EMAIL_FROM=Ektaa <dev.infinitisoftware@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=dev.infinitisoftware@gmail.com
SMTP_PASS=your_app_password_without_spaces
SMTP_TLS_REJECT_UNAUTHORIZED=true
```

## Generate Google App Password

1. Enable 2-Step Verification on the Google account.
2. Open Google Account -> Security -> App passwords.
3. Create an app password for Mail.
4. Copy the generated 16-character value.
5. Paste it into `SMTP_PASS` and remove spaces.

## Common causes of 535 auth failure

- `SMTP_USER` does not match the Google account that generated the app password.
- `SMTP_PASS` is account password, not app password.
- `SMTP_PASS` has spaces or extra characters.
- Workspace/organization policies block SMTP auth/app passwords.
- Google flagged the sign-in attempt and blocked it.

## Debug endpoint (development only)

- `GET /api/v1/_debug/email/test?to=you@example.com`
- Returns provider + redacted SMTP config and `sendResult`:
  - `sent`
  - `logged`
  - `failed`
