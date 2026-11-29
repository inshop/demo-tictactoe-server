# Architecture

The NestJS server of the tic-tac-toe demo. Code lives in `src/`, in four layers.

## Layers

- `domain`: pure game rules. It imports nothing from Nest, the database or transport.
- `persistence`: entities, repositories and migrations.
- `application`: services.
- `transport`: HTTP controllers and the socket.io gateway.

Which layer may import which:

- `transport` imports `application`.
- `application` imports `domain` and `persistence`.
- `persistence` imports `domain`.
- `domain` imports no other layer.
- Never the other way: a lower layer does not import a layer above it.
- `configuration` (`src/configuration`) is importable by every layer except `domain`.

The rule is enforced by `import-x/no-restricted-paths` in `eslint.config.mjs`, and `no-restricted-imports` keeps `@nestjs/*` out of `src/domain`. Layer folders are created by the task that first needs them.

## Mechanisms

Each later task fills in its own mechanism and its `Today` line.

### Configuration

One path: `SettingsModule` in `src/configuration/settings.module.ts` loads the settings through `@nestjs/config`. Defaults live only in `src/configuration/defaults.ts`. Parsing and validation live only in `readSettings` in `src/configuration/settings.ts`. Code reads values through `ConfigService<Settings, true>`. The settings are `PORT`, `WEB_ORIGIN`, `DATABASE_PATH` and `LEAVE_GRACE_MS`, described in `.env.example`.

Today: all four settings are read; `PORT`, `WEB_ORIGIN` and `DATABASE_PATH` are used (`DATABASE_PATH` by persistence), `LEAVE_GRACE_MS` is used by the realtime gateway.

### HTTP API

One path: controllers live in `src/transport` and are registered in `HttpApiModule`. CORS is set only through `applyCors` in `src/transport/cors.ts`, which allows `WEB_ORIGIN` and no other origin. The contract is in `docs/protocol.md`.

Today: `GET /health`, `POST /players`, `POST /games`, `POST /games/:id/join`, `GET /games/:id`, `GET /stats/players` and `GET /stats/games`. Game reads and writes go only through `GamesService`, and `move` is the one path for moves. Stats reads go only through `StatsService`.

### Persistence and migrations

One path: `DatabaseModule` in `src/persistence` opens the database through `databaseOptions` in `src/persistence/database-options.ts`, at `DATABASE_PATH`. The schema comes only from the migrations listed in `databaseOptions`. Migrations run at startup, and `synchronize` is off.

Today: the `players` and `games` tables.

### Realtime gateway

One path: `GameGateway` in `src/transport/realtime/game.gateway.ts`, registered in `RealtimeModule`, on the HTTP port. The handshake token is checked by `authenticateSocket` through `PlayersService.findByToken`. Every move goes only through `GamesService.move`, and leaving a game in any state (`GamesService.leave`), abandoning and rematch are `GamesService` operations. The leave grace is scheduled only through `Clock.schedule`, by `LeaveTimers`. The socket.io CORS origin is set only in `applyCors`. The contract is in `docs/protocol.md`.

Today: `game:join`, `game:move` and `game:rematch` from the client, and `game:state`, `game:over`, `game:error`, `game:opponent-left`, `game:rematch-offered` and `game:rematch-started` from the server. Rematch requests and departures from finished games are held in memory.

### Game rules

One path: pure functions in `src/domain`. `applyMove` in `src/domain/move.ts` and `findOutcome` in `src/domain/outcome.ts` decide every move, win and draw.

Today: board, turn, move validation, win and draw.
