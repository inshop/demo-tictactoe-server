# AGENTS.md

Rules for every change in this repository. Each is checked by a check or by a reviewer reading the diff. The numbers below live here and in the checks; the project may change them in both.

## Size and shape

- A product file has at most 400 counted lines. Blank lines and comments do not count.
- A function has complexity 20 at most.
- A folder holds at most 12 product files. Tests and fixtures do not count.
- A subfolder holds at least 3 product files.
- A file name does not repeat its folder name.
- No folder named `utils`, `helpers`, `misc` or `common`.
- Before a file passes about 85% of its limit, split it by responsibility in a move-only change. Never squeeze code under a limit: no joined lines, no shortened names.
- A new responsibility goes in its own file, named for it, in the folder of that responsibility.
- Search for an existing helper before writing one.
- Remove what a change leaves unused: files, exports, imports, comments and commented-out code.

## Tests

- Every task adds its own tests on top of the base.
- A test fails when the change is reverted.
- A test checks behavior through the public interface: no private calls, no mock call counts, no large snapshots.
- Use fake time instead of sleeping.
- Product code never imports a test library.
- Never loosen, skip or delete a test, or raise a timeout or a retry count, to make a check pass.

## Changes

- Make the smallest change that does the task.
- Fix the cause, not the symptom.
- One general rule, no special case for one input or one name.
- A capability goes away only when the task says so.
- No new dependency unless the task needs it.
- The HTTP and socket contract lives in `docs/protocol.md`. It changes in the same change as the code that changes it.

## Code

- An external service sits behind an interface of its kind.
- Time, configuration and logs each go through one place.
- No value that belongs in the settings is written in the code. Defaults live only in `src/configuration/defaults.ts`.
- A secret is never logged, put in a URL or sent to a client.
- The layers and which may import which are in `ARCHITECTURE.md`. A change to a mechanism it describes goes into the one path the file names, and updates that section and its `Today` line.

## Database

- A database change is a migration. A migration never edits an older one.

## Language

- Code, comments and commit messages are in English.

## Checks

CI job `checks` (`.github/workflows/ci.yml`) runs these commands, in this order, and `.swarmloop.json` lists the same commands:

1. `npm run format:check`: Prettier
2. `npm run lint`: typescript-eslint strictTypeChecked, size, complexity, import cycles and layers
3. `npm run typecheck`: `tsc --noEmit`
4. `npm run knip`: unused files and exports
5. `npm run check:structure`: folder and file shape
6. `npm test`: Jest, in random order
7. `npm run build`
8. `npm run smoke`: starts the built server and checks `GET /health`
