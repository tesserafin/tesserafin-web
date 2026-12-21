/**
 * Rebuilds the Theme Studio's Google Fonts catalogue:
 * `src/apps/modern/features/themeStudio/googleFonts.catalogue.json`.
 *
 * Google publishes the catalogue without CORS, so a browser cannot read it: it ships with the app
 * and is refreshed by running `npm run update:google-fonts`. A family whose licence does not allow
 * a theme to carry its files stops the script.
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TARGET = fileURLToPath(
    new URL(
        '../src/apps/modern/features/themeStudio/googleFonts.catalogue.json',
        import.meta.url
    )
);
const METADATA = 'https://fonts.google.com/metadata/fonts';
const TREES = 'https://api.github.com/repos/google/fonts/git/trees';

/** The folders of github.com/google/fonts, which is sorted by licence. All allow redistribution. */
const LICENCES = ['ofl', 'apache', 'ufl'];

async function get(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.text();
}

/** Google prefixes its JSON with `)]}'` on some routes. */
const parse = (text) => JSON.parse(text.slice(text.indexOf('{')));

const folderName = (family) => family.toLowerCase().replace(/[^a-z0-9]/g, '');

const root = parse(await get(`${TREES}/main`)).tree;
const licenceOf = new Map();
for (const licence of LICENCES) {
    const { sha } = root.find(({ path }) => path === licence);
    const { tree, truncated } = parse(await get(`${TREES}/${sha}`));
    if (truncated) throw new Error(`The ${licence} folder was truncated.`);
    for (const { path } of tree) {
        if (!licenceOf.has(path)) licenceOf.set(path, licence);
    }
}

const families = parse(await get(METADATA)).familyMetadataList.sort(
    (a, b) => a.popularity - b.popularity || (a.family < b.family ? -1 : 1)
);

const lines = [];
for (const { family, fonts, subsets } of families) {
    const licence =
        licenceOf.get(folderName(family)) ??
        // A few folders are named differently; the family's own page states its licence.
        parse(await get(`${METADATA}/${encodeURIComponent(family)}`)).license;
    if (!LICENCES.includes(licence)) {
        throw new Error(`${family}: licence "${licence}" is not accepted.`);
    }
    lines.push(
        JSON.stringify([
            family,
            licence,
            // The weights a theme may declare: the odd axis goes down to 1 or up to 1000.
            Object.keys(fonts)
                .filter((face) => /^[1-9]00i?$/.test(face))
                .join(' '),
            subsets.filter((subset) => subset !== 'menu').join(' ')
        ])
    );
}

writeFileSync(TARGET, `[\n${lines.join(',\n')}\n]\n`);
console.log(`[update:google-fonts] ${lines.length} families.`);
