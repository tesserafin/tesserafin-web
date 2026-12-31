# Rules for agents

**No legacy to maintain.** Breaking changes are allowed: the server, the API, the SDK and the clients move together. Go
for the target architecture and delete the paths that it makes useless: no detection of an old server, no double
behaviour, no layer of coexistence.

[CONTRIBUTING.md](CONTRIBUTING.md) applies to you as to everybody, and has the map of the code.

| Need | Command |
| --- | --- |
| Install, start | `npm ci`, `npm start` |
| Style, types and unit tests | `npm run validate` |
| Some unit tests | `npx vitest --watch=false --config vite.config.ts <paths>` |
| A real browser without a server | `npm run build:production`, then `npm run test:browser -- <folder>` |
| A real server | `bash ci/serve-e2e.sh --webdir <dist> --exec '<command>'`, in the repository of the server |
| The client of the API, after a change of the contract | `npm run generate:tesserafin-sdk`, then `npm run verify:tesserafin-sdk-fresh` |

## Invariants

- Nothing new in `src/apps/legacy`, and nothing written by hand in `src/lib/tesserafin-sdk/generated`.
- New texts go in `src/strings/en-us.json` only. A text that no code uses fails the tests.
- No token and no address with a token in the console.
- What a page keeps in the browser (`localStorage`, IndexedDB) holds nothing secret but the session itself.
- A dialog has a name, and gives the focus back to what opened it.

## Done means

1. `npm run validate` passes, and so do the browser tests of what you touched.
2. A test fails without the change.
3. You looked at it, on a wide screen and on a phone.
4. What was not tried is written in the pull request.
