# Changelog

## Unreleased

- Project base: NestJS 11 in TypeScript strict mode, Node 24, and CI job `checks` with format, lint, typecheck, unused code, structure, tests, build and smoke checks.
- `GET /health` answers 200 with `{ "status": "ok" }`.
- Settings `PORT`, `WEB_ORIGIN`, `DATABASE_PATH` and `LEAVE_GRACE_MS`, with their defaults in one place.
- SQLite persistence through TypeORM and better-sqlite3 at `DATABASE_PATH`, with the `players` and `games` tables.
- Migrations run at startup, and `synchronize` is off.
- Game rules in `src/domain`: board, turn, move validation, win and draw.
- Routes `GET /stats/players` and `GET /stats/games`, with no token.
- Routes `POST /players`, `POST /games`, `POST /games/:id/join` and `GET /games/:id`, with bearer tokens.
- Real-time play over socket.io on the HTTP port: `game:join`, `game:move` and `game:rematch`, answered with `game:state`, `game:over`, `game:error`, `game:opponent-left`, `game:rematch-offered` and `game:rematch-started`.
- A game becomes abandoned when a seated player has no connection to it for longer than `LEAVE_GRACE_MS`; a player who reconnects in time keeps it.
- The stayer of a finished game gets `game:opponent-left` when the other player leaves, and `game:rematch` on that game then answers `game:error` with code `opponent-left`.
