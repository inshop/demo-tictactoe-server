# Protocol

The HTTP and socket contract of the server. Change this file in the same change as the code that changes the contract.

## HTTP

### GET /health

Answers whether the server is running.

- Response: `200` with body `{ "status": "ok" }`.
- CORS: only the origin in `WEB_ORIGIN` is allowed.

## Socket

Not built yet. The realtime task adds it here.
