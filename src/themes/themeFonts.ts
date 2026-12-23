import browser from 'scripts/browser';

/**
 * Whether web fonts are loaded at all. Televisions use their system fonts with explicit sizes,
 * and a build can opt out of web fonts altogether (`USE_SYSTEM_FONTS`).
 */
export const webFontsEnabled = (): boolean =>
    !(browser.tv && !(browser as { android?: boolean }).android) &&
    !(typeof __USE_SYSTEM_FONTS__ !== 'undefined' && __USE_SYSTEM_FONTS__);

/**
 * Declares an official theme's fonts. The stylesheet (`ui/tokens/<id>.fonts.css`, generated from the
 * theme's manifest) only declares faces: the browser fetches a file when text needs it.
 */
export function loadThemeFonts(load: () => Promise<unknown>): void {
    if (!webFontsEnabled()) return;
    load().catch((err: unknown) => {
        console.warn('[themes] theme fonts unavailable, using fallbacks', err);
    });
}
