/**
 * The icons: three shapes of Material Symbols, cut down to the icons the application names.
 *
 *   npm run generate:icons
 *
 * To add an icon, add its name to `src/ui/components/Icon/icons.json` with an empty value, and run
 * this. The names are those of https://fonts.google.com/icons.
 */
import { Blob, Buffer as Text, Face, Font, shape } from 'harfbuzzjs';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import subsetFont from 'subset-font';

const root = path.resolve(import.meta.dirname, '..');
const list = path.join(root, 'src/ui/components/Icon/icons.json');
const source = path.dirname(
    createRequire(import.meta.url).resolve('material-symbols/package.json')
);

/** Names the server and the older pages use, and what they are called now. */
const RENAMED = {
    info_outline: 'info',
    pause_circle_filled: 'pause_circle',
    play_circle_filled: 'play_circle',
    remove_circle_outline: 'do_not_disturb_on'
};

const read = (style) =>
    fs.readFileSync(path.join(source, `material-symbols-${style}.woff2`));

const bytes = await subsetFont(read('rounded'), '', {
    keepAllGlyphs: true,
    targetFormat: 'sfnt'
});
const face = new Face(new Blob(new Uint8Array(bytes).buffer));
const font = new Font(face);

const glyphsOf = (text) => {
    const buffer = new Text();
    buffer.addText(text);
    buffer.guessSegmentProperties();
    shape(font, buffer);
    return buffer.getGlyphInfos().map(({ codepoint }) => codepoint);
};

const characters = new Map();
for (const code of [...face.collectUnicodes()])
    if (code >= 0xe000)
        characters.set(glyphsOf(String.fromCodePoint(code))[0], code);

const icons = {};
const unknown = [];
for (const name of Object.keys(
    JSON.parse(fs.readFileSync(list, 'utf8'))
).sort()) {
    // A name is a ligature: one glyph for the whole word.
    const [glyph, ...others] = glyphsOf(RENAMED[name] ?? name);
    const code = others.length ? undefined : characters.get(glyph);
    if (code) icons[name] = code.toString(16);
    else unknown.push(name);
}
if (unknown.length) {
    console.error(`No such icon: ${unknown.join(', ')}`);
    process.exit(1);
}
fs.writeFileSync(list, `${JSON.stringify(icons, null, 4)}\n`);

const codes = Object.entries(icons).map(
    ([name, code]) => `    "${name}": "${code}",\n`
);
fs.writeFileSync(
    path.join(path.dirname(list), '_codes.scss'),
    `/* Written by scripts/generate-icons.mjs. */\n$codes: (\n${codes.join('')});\n$link: "${icons.link}";\n`
);

const text = String.fromCodePoint(
    ...new Set(Object.values(icons).map((code) => Number.parseInt(code, 16)))
);
for (const style of ['outlined', 'rounded', 'sharp']) {
    const file = path.join(root, `src/assets/icons/${style}.woff2`);
    fs.writeFileSync(
        file,
        await subsetFont(read(style), text, {
            targetFormat: 'woff2',
            noLayoutClosure: true,
            // The theme sets the weight and the fill; the rest stays as it is.
            variationAxes: { GRAD: 0, opsz: 24, wght: { min: 200, max: 700 } }
        })
    );
    console.info(`${style}: ${Math.round(fs.statSync(file).size / 1024)} KiB`);
}
console.info(`${Object.keys(icons).length} icons`);
