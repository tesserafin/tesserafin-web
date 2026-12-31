# Browser suites

The production build in a real browser, without a Tesserafin server. What needs one is in `tests/e2e`.

```sh
npx playwright install --with-deps chromium firefox webkit
npm run build:production
npm run test:browser              # everything but oneamp
npm run test:browser -- library   # one folder
npm run test:oneamp-browser       # by itself: it measures sound as it plays
```

- **One origin.** `serve.mjs` serves `dist/` and what the suites add to it. The content security
  policy of `index.html` allows no other origin.
- **One server.** `serve()`, a fixture of `support/test.ts`, answers in the place of the server
  (`support/server.ts`). It knows what every page asks; a spec adds its own answers, from the tables of
  `support` or by hand, and changes, holds or refuses them as it goes. It answers what a server would
  say and never works it out: a user who may not see a pack gets a list without it. A question without an
  answer fails the test.
- **Browsers.** Chromium runs everything. Firefox and WebKit run `journeys`: signing in, finding a film,
  playing it, moving in it and taking it up again, with a real film. Where WebKit cannot be installed, the
  image of Playwright has it: start `npx playwright run-server --port 4330` in it with the network of the
  host, and set `PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:4330/`. It is not Safari on an iPhone, whose
  video player, full screen and gestures only a device can check.
- **Screens.** `mobile.spec.ts` and `*.mobile.spec.ts` run on a Pixel 7, `tv.spec.ts` and
  `*.tv.spec.ts` at 1920×1080 without touch, everything else at 1440×900.
- **Components.** `dialogs`, `playerMenus` and `oneamp` also mount real modules on a page of their own
  (`<suite>/harness`, built by `webpack.config.js`), with stand-ins for the parts of the application
  that need a server.
- **Readers.** `readers/books.spec.ts` opens a book of each format in the application, also in Firefox
  and WebKit. `readers/fixtures/make-books.mjs` says how each was made: the Kindle ones come from calibre.
  The PDF player has a page of its own in `readers/harness`, which makes the same calls to pdf.js, on
  the worker of the production build. `npm run test:epub-xmldom-fallback` covers a library no longer in
  the application, as long as the repository asks for that check.
  `node tests/browser/readers/fixtures/make-fixtures.mjs` writes the documents again, byte for byte.
