/**
 * An official theme's own CSS (RFC-0007 §7). It lives in the theme's manifest and goes through the
 * same compiler as anyone's, so a Studio copy of the theme carries it and nothing about an official
 * theme is out of a community theme's reach.
 *
 * Imported only by the lazy chunk of a theme that has CSS: the compiler never reaches start-up.
 */

import type { ThemeManifest } from './contract';
import { compileWebSource, officialThemeScope } from './webSource';

/** Adds the theme's compiled CSS to the document, once. Its scope decides when it applies. */
export function mountOfficialSource(manifest: ThemeManifest): void {
    const source = manifest.renderers?.web?.source;
    if (source?.kind !== 'css' || typeof document === 'undefined') return;
    const id = `tesserafin-official-source-${manifest.id}`;
    if (document.getElementById(id)) return;
    const result = compileWebSource(
        source.css,
        officialThemeScope(manifest.id)
    );
    if (!result.ok) {
        // Unreachable for a shipped theme: `officialPackages.test.ts` compiles each one.
        console.error(`[themes] the CSS of "${manifest.id}" was refused`);
        return;
    }
    const style = document.createElement('style');
    style.id = id;
    style.textContent = result.css;
    document.head.appendChild(style);
}
