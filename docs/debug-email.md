# Debug Email Endpoint

This endpoint is available only when `NODE_ENV=development`.

## Test with curl

```bash
curl "http://localhost:4000/api/v1/_debug/email/test?to=someone@gmail.com"
```

It also accepts `POST /api/v1/_debug/email/test` with `to` in query or JSON body.
