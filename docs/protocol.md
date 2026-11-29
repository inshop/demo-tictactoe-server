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

A socket.io server on the same port as the HTTP server. Clients play a game in the room of that game.

### Connection

- The handshake `auth` carries the player token: `{ "token": "<token from POST /players>" }`. The token is checked the same way as the HTTP bearer token. Never put it in the URL.
- A missing or unknown token refuses the connection with `connect_error` and the message `Unauthorized`.
- CORS: only the origin in `WEB_ORIGIN` is allowed.

### Events from the client

- `game:join { "gameId": string }`: puts the socket in the room of the game. Only a player seated in the game may join. Answers `game:state` to the room. Join again after a reconnect.
- `game:move { "gameId": string, "cell": integer }`: plays `cell`, 0 to 8, as the sender's mark. The server checks the move and stores it through the one move path.
- `game:rematch { "gameId": string }`: asks for a rematch of a finished game.

### Events from the server

- `game:state`: the public state of the game, the same body as `GET /games/:id`. Sent to every socket in the room after each `game:join` and each valid `game:move`.
- `game:over { "result": "win" | "draw", "winnerId": string | null }`: sent to the room after the `game:state` of the move that ends the game. `winnerId` is the id of the winner and `null` for a draw. The game is stored as finished, so `GET /stats/players` counts it.
- `game:opponent-left`: sent to the room when a game is abandoned because a player has had no connection to it for longer than `LEAVE_GRACE_MS`. It is also sent for a finished game when a player has had no connection to it for that long.
- `game:rematch-offered`: sent to the other player's sockets when one player asks for a rematch.
- `game:rematch-started { "gameId": string }`: sent to the room when both players have asked. `gameId` is a new active game with the same two players and the seats swapped. Send `game:join` for it to get its state.
- `game:error { "code": string, "message": string }`: sent only to the socket that sent an invalid move or request. The codes:
  - `not-active`: the game is waiting, finished or abandoned.
  - `not-your-turn`: it is the other mark's turn.
  - `invalid-cell`: the cell is not an integer from 0 to 8.
  - `cell-taken`: the cell already holds a mark.
  - `not-finished`: a rematch of a game that is not finished, including an abandoned one.
  - `opponent-left`: a rematch of a finished game whose opponent has left.
  - `not-player`: the sender is not seated in the game.
  - `not-found`: the game does not exist.
  - `invalid-request`: the payload is malformed.

### Leaving

When the last socket of a seated player in a game closes, the server waits `LEAVE_GRACE_MS`. A `game:join` by that player in the time cancels the wait, and the player gets `game:state`. When the time runs out, a waiting or active game becomes abandoned with `finishedAt` set, `GET /stats/games` lists it as abandoned, a join over HTTP answers `409`, and the room gets `game:opponent-left`. A finished game stays finished and its stats do not change; the room gets `game:opponent-left`, a pending rematch request is dropped, and a later `game:rematch` on that game answers `game:error` with code `opponent-left`. A finished game whose rematch has started is not changed, and the room gets no notice for it; the game started by the rematch follows the rules above.
