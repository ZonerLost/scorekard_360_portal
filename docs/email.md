# Email Configuration

This project supports OTP delivery with either:
- `EMAIL_PROVIDER=smtp` (real email delivery)
- `EMAIL_PROVIDER=log` (development fallback)

## Required SMTP env block

```env
EMAIL_PROVIDER=smtp
EMAIL_FROM=Ektaa <dev.infinitisoftware@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=dev.infinitisoftware@gmail.com
SMTP_PASS=your_gmail_app_password
SMTP_TLS_REJECT_UNAUTHORIZED=true
```

## Gmail requirement

Gmail SMTP requires:
- 2-Step Verification enabled on the Google account.
- An App Password generated from Google Account security settings.
- App password entered as `SMTP_PASS`.

`EMAIL_PASSWORD` is deprecated and only used as backward-compatible fallback when `SMTP_PASS` is missing.

## Common `535` reasons

- Wrong app password.
- Using account password instead of app password.
- App password copied with invalid characters.
- `SMTP_USER` does not match the sender account.
- Google account security restrictions for sign-in.

## Startup behavior

- In development, SMTP verify failure logs a warning and runtime provider falls back to `log`.
- In production, SMTP verify failure logs an error.
- Set `SMTP_REQUIRE_VERIFY=true` to fail startup on SMTP verify failure in production.
