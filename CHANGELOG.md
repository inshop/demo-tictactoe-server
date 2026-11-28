# Changelog

## Unreleased

- Project base: NestJS 11 in TypeScript strict mode, Node 24, and CI job `checks` with format, lint, typecheck, unused code, structure, tests, build and smoke checks.
- `GET /health` answers 200 with `{ "status": "ok" }`.
- Settings `PORT`, `WEB_ORIGIN`, `DATABASE_PATH` and `LEAVE_GRACE_MS`, with their defaults in one place.
