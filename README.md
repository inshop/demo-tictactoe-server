# demo-tictactoe-server

The NestJS server of the tic-tac-toe demo, written in TypeScript. Its layers and mechanisms are in `ARCHITECTURE.md`, its HTTP contract in `docs/protocol.md` and its rules for changes in `AGENTS.md`.

## Setup

1. Use Node 24: `nvm use` reads `.nvmrc`.
2. Install the dependencies: `npm ci`.
3. Copy the settings: `cp .env.example .env`. `.env.example` explains each setting.

## Run locally

```
npm run start:dev
```

The server listens on port 3001. Check it with `curl http://localhost:3001/health`, which answers `{"status":"ok"}`.

Routes: `POST /players` (returns a token), then with `Authorization: Bearer <token>` `POST /games`, `POST /games/:id/join` and `GET /games/:id`. `GET /stats/players` and `GET /stats/games?limit=` need no token. See `docs/protocol.md`.

Play is real time over socket.io on the same port: connect with the token in the handshake `auth`, then `game:join`, `game:move` and `game:rematch`. The events are in `docs/protocol.md`.

## Checks

CI job `checks` runs these commands, in this order:

- `npm run format:check`
- `npm run lint`
- `npm run typecheck`
- `npm run knip`
- `npm run check:structure`
- `npm test`
- `npm run build`
- `npm run smoke`

`npm run format` fixes formatting.
