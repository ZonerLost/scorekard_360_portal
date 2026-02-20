# Postman Auth Testing Flow

This flow verifies email OTP and password reset OTP delivery through email.

## Prerequisites

- `EMAIL_PROVIDER` is configured:
  - `smtp` to send real emails.
  - `log` for local development fallback.
- The API is running.
- You have a reachable test email address.

## Flow

1. Register
- Endpoint: `POST /api/v1/auth/register`
- Body:
```json
{
  "role": "parent",
  "email": "your-test-email@example.com",
  "password": "StrongPass123!"
}
```
- Expected: success response with `emailOtpSent: true`.

2. Read verification OTP from email
- Check inbox for the email verification code.
- Use the 6-digit OTP from the message.

3. Verify email
- Endpoint: `POST /api/v1/auth/verify-email`
- Body:
```json
{
  "email": "your-test-email@example.com",
  "code": "123456"
}
```
- Expected: `{ "verified": true }`.

4. Login
- Endpoint: `POST /api/v1/auth/login`
- Body:
```json
{
  "email": "your-test-email@example.com",
  "password": "StrongPass123!"
}
```
- Expected: user payload + `tokens.accessToken` and `tokens.refreshToken`.

5. Refresh access token
- Endpoint: `POST /api/v1/auth/refresh`
- Body:
```json
{
  "refreshToken": "<refresh-token-from-login>"
}
```
- Expected: new `accessToken` and `refreshToken`.

6. Forgot password
- Endpoint: `POST /api/v1/auth/forgot-password`
- Body:
```json
{
  "email": "your-test-email@example.com"
}
```
- Expected: generic success response.

7. Read reset OTP from email
- Check inbox for password reset code.
- Use the 6-digit OTP from the message.

8. Reset password
- Endpoint: `POST /api/v1/auth/reset-password`
- Body:
```json
{
  "email": "your-test-email@example.com",
  "code": "123456",
  "newPassword": "NewStrongPass456!"
}
```
- Expected: `{ "changed": true }`.

## Notes

- OTP expiry is 10 minutes.
- OTP values are not returned by API responses.
