# Browser suites

The production build in a real browser, without a Tesserafin server. What needs one is in `tests/e2e`.

```sh
npx playwright install chromium firefox
npm run build:production
npm run test:browser              # everything but oneamp
npm run test:browser -- library   # one folder
npm run test:oneamp-browser       # by itself: it measures sound as it plays
```

- **One origin.** `serve.mjs` serves `dist/` and what the suites add to it. The content security
  policy of `index.html` allows no other origin.
- **The API is written out.** A spec that needs the API answers in the place of the server
  (`support/*Api.ts`). It answers what the server would say, never computes it: a user who may not see
  a pack gets a list without it. A request nobody declared gets a 501 and fails the test.
- **Screens.** `mobile.spec.ts` and `*.mobile.spec.ts` run on a Pixel 7, `tv.spec.ts` and
  `*.tv.spec.ts` at 1920×1080 without touch, everything else at 1440×900.
- **Components.** `dialogs`, `playerMenus` and `oneamp` also mount real modules on a page of their own
  (`<suite>/harness`, built by `webpack.config.js`), with stand-ins for the parts of the application
  that need a server.
- **Readers.** The PDF and book players need the whole application, so `readers/harness` makes the same
  calls to pdf.js and EPUB.js as they do, on the worker of the production build. EPUB.js uses the
  parser of the browser there; `npm run test:epub-xmldom-fallback` covers the one it brings.
  `node tests/browser/readers/fixtures/make-fixtures.mjs` writes the documents again, byte for byte.
