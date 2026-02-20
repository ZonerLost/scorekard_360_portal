# Troubleshooting Infinite Loading

Use this checklist when browser/Postman requests appear to hang.

## 1) Local health check

```bash
curl -i http://localhost:8080/health
```

Expected:
- HTTP `200`
- JSON body: `{ "ok": true, "ts": "..." }`

## 2) External/domain health check

```bash
curl -i https://YOUR_DOMAIN/health
```

Expected:
- HTTP `200`
- JSON body with `ok: true`

## 3) Preflight (CORS OPTIONS) check

```bash
curl -i -X OPTIONS https://YOUR_DOMAIN/api/v1 \
  -H "Origin: http://example.com" \
  -H "Access-Control-Request-Method: GET"
```

Expected:
- HTTP `204` or `200`
- CORS headers present (for example `access-control-allow-origin`, `access-control-allow-methods`)

## 4) Interpret server logs

Request diagnostics log on `finish` and includes:
- method
- url
- statusCode
- durationMs

If **no logs appear** for your request:
- likely proxy/firewall/DNS/binding problem
- verify server binds to `0.0.0.0` and the correct `PORT`
- verify reverse proxy forwards to the Node port

If logs appear but **no finish log**:
- request is stuck in middleware/handler
- inspect recent middleware and route handlers for missing `res.send/res.json/res.end` or missing `next()`

If OPTIONS is slow or blocked:
- verify preflight is not rate-limited
- verify CORS middleware handles OPTIONS before app routes

## 5) Quick path checks

```bash
curl -i http://localhost:8080/
curl -i http://localhost:8080/health
curl -i http://localhost:8080/api/v1/health
```
