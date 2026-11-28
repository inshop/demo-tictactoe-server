# Protocol

The HTTP and socket contract of the server. Change this file in the same change as the code that changes the contract.

## HTTP

### GET /health

Answers whether the server is running.

- Response: `200` with body `{ "status": "ok" }`.
- CORS: only the origin in `WEB_ORIGIN` is allowed.

### Authentication

The game routes need `Authorization: Bearer <token>`, with the token from `POST /players`. A missing header, a header that is not `Bearer`, or an unknown token answers `401`.

### POST /players

Creates a player. The token is returned only here and is stored only as a hash.

- Request: body `{ "name": string }`, trimmed, 1 to 20 characters.
- Response: `201` with `{ "id": string, "name": string, "token": string }`.
- Errors: `400` for a missing, empty, too long or non-string name.

### Game state

Each game route answers with the public state: `{ "id", "x": { "id", "name" }, "o": { "id", "name" } | null, "board": ("X" | "O" | null)[9], "nextTurn": "X" | "O", "status": "waiting" | "active" | "finished" | "abandoned", "result": "win" | "draw" | null, "winner": "X" | "O" | null }`. It never holds a token.

### POST /games

Creates a waiting game with the caller as X.

- Request: header `Authorization: Bearer <token>`, no body.
- Response: `201` with the game state.
- Errors: `401`.

### POST /games/:id/join

Seats the caller as O and makes the game active. The creator joining their own game gets the state unchanged.

- Request: header `Authorization: Bearer <token>`, no body.
- Response: `200` with the game state.
- Errors: `401`; `404` for an unknown game; `409` when the game is not waiting.

### GET /games/:id

- Request: header `Authorization: Bearer <token>`.
- Response: `200` with the game state.
- Errors: `401`; `404` for an unknown game.

### GET /stats/players

No token needed. Counts finished games only; abandoned, waiting and active games count in no number.

- Response: `200` with `[{ "id", "name", "played", "wins", "losses", "draws" }]` for every player, ordered by wins descending, then name.

### GET /stats/games

No token needed. Lists finished and abandoned games, newest first.

- Request: query `limit`, an integer from 1 to 100, default 20.
- Response: `200` with `[{ "id", "xName", "oName": string | null, "status": "finished" | "abandoned", "result": "win" | "draw" | null, "winnerName": string | null, "finishedAt": ISO text }]`.
- Errors: `400` for a `limit` that is not an integer from 1 to 100.

## Socket

Not built yet. The realtime task adds it here.
