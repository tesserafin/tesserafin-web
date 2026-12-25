/** From what a person chose to what the page shows. */

import type { ShownTheme } from './platform/contract';
import { lightDevice, officialTheme } from './registry';
import { showThemes } from './shownTheme';
import { studioFrame } from './studioFrame';

/** What stands, instead of an official theme, for the draft applied on this device. */
export const APPLIED_DRAFT = 'draft';

export interface ChosenThemes {
    /** This device's own choice, before the account's. */
    local?: string;
    account?: string;
    /** The theme the account published from the Theme Studio, as text. */
    studio?: string;
    /** The dashboard's, unless it is the application's. */
    dashboard?: string;
}

/** Someone's own theme. Most people have none, and never load the code that compiles one. */
async function ownTheme({
    local,
    studio
}: ChosenThemes): Promise<ShownTheme | undefined> {
    if (local ? local !== APPLIED_DRAFT : !studio) return undefined;
    try {
        const { accountTheme, appliedTheme } = await import(
            'apps/modern/features/themeStudio/ownThemes'
        );
        return await (local ? appliedTheme() : accountTheme(studio!));
    } catch (error) {
        console.warn('[themes] could not load your own theme', error);
        return undefined;
    }
}

let latest = 0;
let shown: ChosenThemes | undefined;

/** Shows what a person chose. Of several calls, only the last one counts. */
export async function showChosenThemes(chosen: ChosenThemes): Promise<void> {
    if (studioFrame) return;
    const call = ++latest;
    shown = chosen;
    const { account, dashboard } = chosen;
    const local = chosen.local === APPLIED_DRAFT ? '' : chosen.local;
    const app = (await ownTheme(chosen)) ?? officialTheme(local || account);
    if (call !== latest) return;
    showThemes({
        app,
        dashboard: dashboard ? officialTheme(dashboard) : undefined
    });
}

if (studioFrame) {
    const frame = studioFrame;
    void import('apps/modern/features/themeStudio/framedTheme').then(
        ({ followStudio }) => followStudio(frame)
    );
}

// The device went from light to dark: a theme that follows it does too.
lightDevice()?.addEventListener('change', () => {
    if (shown) void showChosenThemes(shown);
});
