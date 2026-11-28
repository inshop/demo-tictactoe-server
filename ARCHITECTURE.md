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

Today: all four settings are read; `PORT` and `WEB_ORIGIN` are used, `DATABASE_PATH` and `LEAVE_GRACE_MS` wait for their tasks.

### HTTP API

One path: controllers live in `src/transport` and are registered in `HttpApiModule`. CORS is set only through `applyCors` in `src/transport/cors.ts`, which allows `WEB_ORIGIN` and no other origin. The contract is in `docs/protocol.md`.

Today: `GET /health`.

### Persistence and migrations

Not built: to be filled in by the persistence task.

Today: nothing.

### Realtime gateway

Not built: to be filled in by the realtime task.

Today: nothing.

### Game rules

Not built: to be filled in by the game rules task.

Today: nothing.
