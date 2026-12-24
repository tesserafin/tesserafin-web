import OFFICIAL_THEMES from '../official';
import { getThemeEntry } from '../registry';
import type { ThemeSummary } from './contract';

/**
 * The theme behind a registry id, e.g. `official.classic` or `official.glass.light`: a registry
 * entry is not one-to-one with a theme, `official.glass.light` is a second entry for Glass.
 */
export function getThemeSummary(themeId: string): ThemeSummary | undefined {
    const id = getThemeEntry(themeId)?.tokenThemeId ?? themeId;
    return OFFICIAL_THEMES.find((theme) => theme.id === id);
}
