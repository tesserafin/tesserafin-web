/**
 * The presentation of the official themes, by registry id (RFC-0007 §4.6).
 *
 * A registry entry is not one-to-one with a theme: `official.glass.light` is a second entry for
 * Glass, and the old colour presets have no manifest, so they get the platform's defaults.
 *
 * The documents are imported statically because the first paint needs them. Only `id` and
 * `presentation` are read, by static property access: that lets webpack drop the rest of each one
 * from the start-up bundle. The Theme Studio, which needs the whole of them, imports the files with
 * a `?document` query, which makes its copy a separate module in its own chunk.
 */

import classicManifest from '../../../tesserafin-design/themes/classic/theme.json';
import editionManifest from '../../../tesserafin-design/themes/edition/theme.json';
import cinemaManifest from '../../../tesserafin-design/themes/cinema/theme.json';
import vibrantManifest from '../../../tesserafin-design/themes/vibrant/theme.json';
import glassManifest from '../../../tesserafin-design/themes/glass/theme.json';

import { getThemeEntry } from '../registry';

import type { ThemeManifest } from './contract';

/** What the application reads of a manifest. Nothing else of it reaches the start-up bundle. */
export type RuntimeManifest = Pick<ThemeManifest, 'id' | 'presentation'>;

const read = (id: string, presentation: unknown): [string, RuntimeManifest] => [
    id,
    { id, presentation: presentation as ThemeManifest['presentation'] }
];

// Spelled out key by key, never spread: a spread reads every key and would keep them all.
const MANIFESTS: Readonly<Record<string, RuntimeManifest>> = Object.fromEntries(
    [
        read(classicManifest.id, classicManifest.presentation),
        read(editionManifest.id, editionManifest.presentation),
        read(cinemaManifest.id, cinemaManifest.presentation),
        read(vibrantManifest.id, vibrantManifest.presentation),
        read(glassManifest.id, glassManifest.presentation)
    ]
);

/**
 * The manifest backing a registry theme id, or `undefined` when the entry has none.
 *
 * @param themeId A registry id, e.g. `official.classic`, `official.glass.light`, `blueradiance`.
 */
export function getManifestForThemeId(
    themeId: string
): RuntimeManifest | undefined {
    const entry = getThemeEntry(themeId);
    // Same resolution as `useAppTheme`'s `data-rf-theme`: a `.light` entry renders its parent
    // theme's tokens, and must therefore also render its parent theme's presentation.
    return MANIFESTS[entry?.tokenThemeId ?? themeId];
}

/**
 * Every theme id that declares a manifest. Read by the parity assertions in
 * `ui/presentation/PresentationContext.test.tsx`, not by the app: a registry rename would otherwise
 * orphan a manifest silently — the theme would keep its palette and quietly lose its presentation,
 * with nothing failing.
 */
export const MANIFEST_THEME_IDS = Object.keys(MANIFESTS);
