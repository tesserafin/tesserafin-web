/**
 * The official themes a draft can be started from, as **immutable sources**.
 *
 * `Object.freeze` here is not decoration. The Studio's editing model is structural sharing: a new
 * revision reuses every untouched branch of the previous one, and the first revision's branches are
 * the official theme's own objects. Without a freeze, a bug that mutated a token in place would
 * silently rewrite the shipped theme for the rest of the session — the draft would look correct and
 * the official theme would not. Frozen, that bug throws in strict mode instead of corrupting.
 *
 * The manifests are imported from `tesserafin-design/themes/` rather than restated, so "start from
 * Classic" means the real Classic and cannot drift from it.
 */

/*
 * `?document`: the whole manifest, as a module of its own. The start-up bundle imports the same
 * files for three keys only, and webpack drops every other key from ITS copy only because no
 * module in the same build reads them there (`themes/platform/manifests.ts`). The Studio needs the
 * rest — name, author, licence, lineage — and gets it from this copy, in its own lazy chunk.
 */
import classicManifest from '../../../../../tesserafin-design/themes/classic/theme.json?document';
import editionManifest from '../../../../../tesserafin-design/themes/edition/theme.json?document';
import cinemaManifest from '../../../../../tesserafin-design/themes/cinema/theme.json?document';
import vibrantManifest from '../../../../../tesserafin-design/themes/vibrant/theme.json?document';
import vibrantTokens from 'ui/tokens/official.vibrant';
import editionTokens from 'ui/tokens/official.edition';
import cinemaTokens from 'ui/tokens/official.cinema';
import glassManifest from '../../../../../tesserafin-design/themes/glass/theme.json?document';
import type { ThemeManifest } from 'themes/platform/contract';
import classicTokens from 'ui/tokens/official.classic';
import glassTokens from 'ui/tokens/official.glass';
import type { TesserafinTokens } from 'ui/tokens/types';

export interface OfficialThemeSource {
    id: string;
    name: string;
    manifest: ThemeManifest;
    tokens: TesserafinTokens;
}

function deepFreeze<T>(value: T): T {
    if (value !== null && typeof value === 'object') {
        for (const child of Object.values(value)) deepFreeze(child);
        Object.freeze(value);
    }
    return value;
}

export const OFFICIAL_SOURCES: readonly OfficialThemeSource[] = deepFreeze([
    {
        id: (classicManifest as ThemeManifest).id,
        name: (classicManifest as ThemeManifest).name,
        manifest: classicManifest as ThemeManifest,
        tokens: classicTokens
    },
    {
        id: (glassManifest as ThemeManifest).id,
        name: (glassManifest as ThemeManifest).name,
        manifest: glassManifest as ThemeManifest,
        tokens: glassTokens
    },
    {
        id: (editionManifest as ThemeManifest).id,
        name: (editionManifest as ThemeManifest).name,
        manifest: editionManifest as ThemeManifest,
        tokens: editionTokens
    },
    {
        id: (cinemaManifest as ThemeManifest).id,
        name: (cinemaManifest as ThemeManifest).name,
        manifest: cinemaManifest as ThemeManifest,
        tokens: cinemaTokens
    },
    {
        id: (vibrantManifest as ThemeManifest).id,
        name: (vibrantManifest as ThemeManifest).name,
        manifest: vibrantManifest as ThemeManifest,
        tokens: vibrantTokens
    }
]);

export function getOfficialSource(id: string): OfficialThemeSource | undefined {
    return OFFICIAL_SOURCES.find((source) => source.id === id);
}
