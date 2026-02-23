# Deploying to Vercel

## Required Environment Variables

Set these in the Vercel Project Settings -> Environment Variables:

- `NODE_ENV=production`
- `MONGO_URI=<Mongo Atlas connection string>`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `JWT_ACCESS_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `CORS_ORIGIN=<your frontend domain>`
- `AWS_REGION`
- `AWS_S3_BUCKET`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_S3_PUBLIC_BASE_URL` (optional)
- `EMAIL_PROVIDER` (`smtp` or `log`)
- `SMTP_HOST` (if `EMAIL_PROVIDER=smtp`)
- `SMTP_PORT` (if `EMAIL_PROVIDER=smtp`)
- `SMTP_USER` (if `EMAIL_PROVIDER=smtp`)
- `SMTP_PASS` (if `EMAIL_PROVIDER=smtp`)
- `SMTP_FROM` (if `EMAIL_PROVIDER=smtp`)

## Vercel Setup Steps

1. Import your Git repository into Vercel.
2. If this is a monorepo, set Root Directory to `scorekard-backend`.
3. Set Install Command to `npm install`.
4. Set Build Command to `npm run build`.
5. Leave Output Directory empty.
6. Add all required environment variables.
7. Deploy.

## Health Check URLs

- `https://<your-vercel-domain>/health`
- `https://<your-vercel-domain>/api/v1/health`

## Swagger Docs URLs

- `https://<your-vercel-domain>/docs`
- `https://<your-vercel-domain>/api/v1/docs.json`

## Notes

- Vercel cannot connect to your local MongoDB instance. Use MongoDB Atlas or another publicly reachable MongoDB deployment.
- Never commit AWS keys, JWT secrets, SMTP credentials, or any other sensitive values.
