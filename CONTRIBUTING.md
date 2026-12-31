# Contributing to Tesserafin Web

This guide is for the browser client. The server has
[its own](https://github.com/tesserafin/tesserafin/blob/master/CONTRIBUTING.md).
The [code of conduct](https://github.com/tesserafin/tesserafin/blob/master/CODE_OF_CONDUCT.md) gives the address to
write to when something goes wrong.

## Before you write code

- **A bug:** [open an issue](https://github.com/tesserafin/tesserafin-web/issues) with the version, the browser and the
  steps, or send the correction straight away. For a vulnerability, follow [SECURITY.md](SECURITY.md) instead, and tell
  nobody else.
- **Something new:** open an issue first and wait for an answer. The
  [roadmap](https://github.com/tesserafin/tesserafin/issues/129) says what comes next. A new setting needs a reason: what
  is good for everybody is simply on.
- **A translation:** not now. The interface still changes every week, so new texts are in English only, in
  `src/strings/en-us.json`.

[README.md](README.md) says how to install and start the client. It needs a server, or the browser tests, which bring
their own answers.

## A pull request

1. **One subject.** A correction and a clean-up are two pull requests.
2. **The checks pass before anybody reviews it.** `npm run validate` on your machine first, and the browser tests of
   what you touched ([how](tests/browser/README.md)).
3. **A test that fails without your change**, for a correction as for something new. If you could not write one, or
   could not try something, say so in the description: "not tried in Safari" is useful.
4. **A picture before and after**, when something looks different, on a wide screen and on a phone.
5. **English** for the code, the documentation and the discussion.

The [design documents](docs/tesserafin/README.md) say what was decided, and why.

`main` moves by fast-forward only, so rebase your branch instead of merging `main` into it.

## Tools that write code

You may use them, for the code and for the text. Say so in the pull request, under *Code assistance*. The three rules are
the same as for everybody: one subject, the checks pass first, and **you answer for every line**. If you cannot explain
a change, do not send it.

## The code

| Where | What |
| --- | --- |
| `src/apps/modern` | The interface, on a computer, a phone and a television |
| `src/apps/dashboard` | The pages of the administrator |
| `src/apps/wizard` | The first start |
| `src/apps/legacy` | What is left of the previous interface. **Nothing new goes there** |
| `src/ui` | The components, the icons and the tokens of the design |
| `src/lib/tesserafin-sdk` | The client of the API, generated from the contract of the server. Never edit `generated/` |
| `src/plugins` | The players |
| `tests/browser` | A real browser, without a server |
| `tests/e2e` | A real browser and a real server |

- **TypeScript and React** for every new file. The components come from `src/ui` first, then from
  [MUI](https://mui.com/material-ui/getting-started/); what the server says is kept by
  [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview).
- **Colours, sizes and spaces are tokens** (`src/ui/tokens`), so that a theme can change them.
- **A mouse, a keyboard, a remote and a screen reader** must all reach what you add.
- **No request to anybody but the server.** The content security policy of the page forbids it.
- The browsers that must work are under `browserslist` in [package.json](package.json).

## Licence

Tesserafin Web is under [GPL-2.0-or-later](LICENSE), and what you send is too. You keep your copyright. It is a fork of
[Jellyfin Web](https://github.com/jellyfin/jellyfin-web), whose authors keep theirs.
