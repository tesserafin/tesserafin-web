#!/usr/bin/env node
/**
 * Builds the official themes for the web client: `npm run generate:tokens`.
 *
 * A theme is a folder of `tesserafin-design/themes/`: `theme.json`, `tokens.json`, and when it has
 * them `theme.css` and `fonts/`. Everything is validated, then written to `src/themes/official/`:
 *
 *   - `<id>.css`: the theme's tokens, its fonts and its own CSS, compiled like anyone's;
 *   - `index.ts`: loads these stylesheets with the app, and says what it has to know of each theme;
 *   - `sources.ts`: the themes as the Theme Studio copies them.
 *
 * The output depends on nothing but these files, so `npm run verify:tokens-fresh` can tell whether
 * it is up to date.
 */
import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokenCss } from '../../src/themes/platform/themeCss.ts';
import { withVocabulary } from '../../src/themes/platform/vocabulary.ts';
import {
    compileWebSource,
    themeScope
} from '../../src/themes/platform/webSource.ts';
import { assertValid } from './validate-schema.mjs';

const DESIGN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const THEMES = join(DESIGN, 'themes');
const OUTPUT = resolve(DESIGN, '..', 'src', 'themes', 'official');

/** In the order people choose from. The first one is shown where nobody chose. */
const ORDER = ['classic', 'edition', 'cinema', 'vibrant', 'glass'];

const readJson = (...path) => JSON.parse(readFileSync(join(...path), 'utf8'));

const schema = {
    theme: withVocabulary(readJson(DESIGN, 'schema', 'theme.schema.json')),
    tokens: readJson(DESIGN, 'schema', 'tokens.schema.json')
};

const header = (source) =>
    `/* Generated from ${source} by \`npm run generate:tokens\`: do not edit. */\n`;

/** Where a file of a theme is, from the output folder. */
const pathTo = (slug, file) =>
    `../../../tesserafin-design/themes/${slug}/${file}`;

function readTheme(slug) {
    const folder = join(THEMES, slug);
    const manifest = readJson(folder, 'theme.json');
    const tokens = readJson(folder, 'tokens.json');
    assertValid(schema.theme, manifest, `${slug}/theme.json`);
    assertValid(schema.tokens, tokens, `${slug}/tokens.json`);
    const missing = (manifest.fonts ?? []).filter(
        ({ file }) => !existsSync(join(folder, file))
    );
    if (missing.length > 0) {
        throw new Error(
            `${slug}/theme.json names missing files: ${missing.map(({ file }) => file).join(', ')}`
        );
    }
    const css = join(folder, 'theme.css');
    return {
        slug,
        manifest,
        tokens,
        css: existsSync(css) ? readFileSync(css, 'utf8') : ''
    };
}

/** The fonts keep their own names: these files ship with the app, and any theme may use them. */
const fontFace = (slug, font) => `@font-face {
    font-family: "${font.family}";
    font-style: ${font.style ?? 'normal'};
    font-weight: ${font.weight ?? 400};
    font-display: swap;
    src: url("${pathTo(slug, font.file)}") format("woff2");${
        font.unicodeRange ? `\n    unicode-range: ${font.unicodeRange};` : ''
    }
}
`;

function stylesheet({ slug, manifest, tokens, css }) {
    const compiled = compileWebSource(css, themeScope(manifest.id));
    if (!compiled.ok) {
        const issues = compiled.issues.map(
            ({ line, message }) => `${slug}/theme.css:${line}: ${message}`
        );
        throw new Error(issues.join('\n'));
    }
    return [
        header(`tesserafin-design/themes/${slug}`),
        tokenCss(manifest, tokens),
        ...(manifest.fonts ?? []).map((font) => fontFace(slug, font)),
        ...(compiled.css ? [compiled.css] : [])
    ].join('\n');
}

const index = (themes) => `${header('tesserafin-design/themes')}
${themes.map(({ manifest }) => `import './${manifest.id}.css';`).join('\n')}

import type { ThemeSummary } from '../platform/contract';

const THEMES: readonly ThemeSummary[] = ${JSON.stringify(
    themes.map(
        ({ manifest: { id, name, modes, presentation, text }, tokens }) => ({
            id,
            name,
            modes,
            backgrounds: Object.fromEntries(
                modes.map((mode) => [mode, tokens.color[mode].background])
            ),
            presentation,
            text
        })
    ),
    null,
    4
)};

export default THEMES;
`;

function sources(themes) {
    const name = ({ slug }, part) => `${slug}${part}`;
    const files = themes.flatMap(({ slug, manifest }) =>
        (manifest.fonts ?? []).map(({ file }, i) => ({
            slug,
            file,
            name: `${slug}File${i}`
        }))
    );
    const imports = themes.flatMap((theme) => [
        `import ${name(theme, 'Manifest')} from '${pathTo(theme.slug, 'theme.json')}';`,
        `import ${name(theme, 'Tokens')} from '${pathTo(theme.slug, 'tokens.json')}';`,
        ...(theme.css
            ? [
                  `import ${name(theme, 'Css')} from '${pathTo(theme.slug, 'theme.css?raw')}';`
              ]
            : [])
    ]);
    const entries = themes.map((theme) => {
        const own = files.filter(({ slug }) => slug === theme.slug);
        return `    {
        manifest: ${name(theme, 'Manifest')} as ThemeManifest,
        tokens: ${name(theme, 'Tokens')} as TesserafinTokens,
        css: ${theme.css ? name(theme, 'Css') : "''"},
        files: {${own.map((file) => `\n            '${file.file}': ${file.name}`).join(',')}${own.length > 0 ? '\n        ' : ''}}
    }`;
    });
    return `${header('tesserafin-design/themes')}
import type { TesserafinTokens } from 'ui/tokens/types';

import type { ThemeManifest } from '../platform/contract';
${imports.join('\n')}
${files.map((file) => `import ${file.name} from '${pathTo(file.slug, file.file)}';`).join('\n')}

export interface OfficialSource {
    manifest: ThemeManifest;
    tokens: TesserafinTokens;
    /** The theme's own CSS, as its author wrote it. */
    css: string;
    /** Path in the theme's package to the address the app serves the file at. */
    files: Readonly<Record<string, string>>;
}

const SOURCES: readonly OfficialSource[] = [
${entries.join(',\n')}
];

export default SOURCES;
`;
}

/** File name in `src/themes/official/` to its text. Throws on the first theme that is not valid. */
export function buildThemes() {
    const themes = ORDER.map(readTheme);
    return Object.fromEntries([
        ...themes.map((theme) => [
            `${theme.manifest.id}.css`,
            stylesheet(theme)
        ]),
        ['index.ts', index(themes)],
        ['sources.ts', sources(themes)]
    ]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const files = buildThemes();
    mkdirSync(OUTPUT, { recursive: true });
    for (const file of readdirSync(OUTPUT))
        if (!(file in files)) rmSync(join(OUTPUT, file));
    for (const [file, text] of Object.entries(files))
        writeFileSync(join(OUTPUT, file), text);
    console.log(
        `[generate:tokens] ${Object.keys(files).length} files in ${OUTPUT}`
    );
}
