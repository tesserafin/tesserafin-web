# tesserafin-design

What the Tesserafin clients share: the format of a theme, its design tokens and the official themes
(`docs/tesserafin/RFC-0007-theme-platform-v2.md`). How a platform draws them is not here: the web
client has `src/ui/` and `src/themes/`.

```
tesserafin-design/
├── schema/
│   ├── theme.schema.json     # a theme's manifest
│   └── tokens.schema.json    # its design tokens
├── themes/<name>/
│   ├── theme.json            # the manifest
│   ├── tokens.json           # the tokens, for each mode
│   ├── theme.css             # the web client's own layer, if the theme has one
│   └── fonts/                # its fonts and their licence, if it has any
├── scripts/
│   ├── validate-schema.mjs       # the parts of JSON Schema these two schemas use
│   └── generate-web-tokens.mjs   # the official themes, for the web client
└── __tests__/
```

After a change here, build the themes again and commit the result:

```sh
npm run generate:tokens
```

It checks every theme, and writes `src/themes/official/`: a stylesheet for each theme, what the app
reads of them at start, and the sources the Theme Studio copies. The same input always gives the same
output, and `npm run verify:tokens-fresh` fails when a theme changed and the output did not.
