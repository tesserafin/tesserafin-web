/**
 * The official themes a draft can be started from, as **immutable sources**.
 *
 * `Object.freeze` here is not decoration. The Studio's editing model is structural sharing: a new
 * revision reuses every untouched branch of the previous one, and the first revision's branches are
 * the official theme's own objects. Without a freeze, a bug that mutated a token in place would
 * silently rewrite the shipped theme for the rest of the session — the draft would look correct and
 * the official theme would not. Frozen, that bug throws in strict mode instead of corrupting.
 */

import type { ThemeManifest } from 'themes/platform/contract';
import SOURCES from 'themes/official/sources';
import type { TesserafinTokens } from 'ui/tokens/types';

export interface OfficialThemeSource {
    id: string;
    name: string;
    /** With the theme's own CSS, as in the manifest of any other theme. */
    manifest: ThemeManifest;
    tokens: TesserafinTokens;
    /** Path in the theme's package to the address the app serves the file at. */
    files: Readonly<Record<string, string>>;
}

function deepFreeze<T>(value: T): T {
    if (value !== null && typeof value === 'object') {
        for (const child of Object.values(value)) deepFreeze(child);
        Object.freeze(value);
    }
    return value;
}

export const OFFICIAL_SOURCES: readonly OfficialThemeSource[] = deepFreeze(
    SOURCES.map(({ manifest, tokens, css, files }) => ({
        id: manifest.id,
        name: manifest.name,
        manifest: css ? { ...manifest, web: { css } } : manifest,
        tokens,
        files
    }))
);

export function getOfficialSource(id: string): OfficialThemeSource | undefined {
    return OFFICIAL_SOURCES.find((source) => source.id === id);
}
