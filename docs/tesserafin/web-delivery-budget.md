# What the client downloads before it starts

`npm run verify:delivery-budget` measures the last production build and refuses it when the first load
is too heavy, or holds code that belongs to a later moment. CI runs it on every pull request, after the
production build. The limits are in [`webpack.delivery-budget.json`](../../webpack.delivery-budget.json).

```bash
npm run build:production
npm run verify:delivery-budget
```

## What is counted

| Tier | Files |
| --- | --- |
| `initial` | the scripts and style sheets `index.html` asks for |
| `startup` | those, and what a boot module (`src/index.jsx`) loads with `import()` |

The second tier is there so that an `import()` at start-up does not make a heavier client look lighter. It
counts every such import, also those a given browser skips: the iOS style sheet, the fonts of a television.

For each tier the check adds up the number of files, their size, and their size compressed with gzip, which
is what a server on the local network sends. Each file is compressed on its own.

Not counted, because the build does not tell which one a visitor gets: the page the router opens first, the
theme, the language, the plugins.

## When it fails

- **`startup.gzipKiB is …, over its ceiling of …`.** The output lists the heaviest files, and which import
  brought them in. Load the new code when it is needed (`import()` from the page that uses it), or raise
  the ceiling in the same pull request and say what the visitor gets for it. The ceilings leave about 5 % of
  room: small changes do not need a change of budget.
- **`"…" is in the first load, in …`.** A file imports a protected module directly. The message names the
  module and the file that holds it; look for the static import that leads to it.
- **`… was it renamed?`** A name in the budget no longer matches anything, so it protects nothing. Give it
  the new name.

After a change that makes the client lighter, lower the ceilings to about 5 % above the new measure.

## Protected modules

`protectedModules` lists the features that must stay out of both tiers, each with the reason. Add one for a
new feature that is heavy and that most visits do not open. The size limits alone would not catch its first
static import, which can be light.

## How it works

`scripts/lib/delivery-stats-plugin.cjs` runs in the production build and writes `delivery-stats/stats.json`:
the chunks of each tier, with their files and the modules they hold. Webpack often merges several modules
into one and names only the first; the plugin lists them all. `scripts/lib/delivery-budget.mjs` does the
comparison, and `tests/delivery/deliveryBudget.test.ts` tests both.
