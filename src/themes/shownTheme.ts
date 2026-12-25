/**
 * The themes of the page: the application's, and the dashboard's when it has one of its own.
 * `chosenTheme.ts` decides which they are, and the root of the application draws the one of the
 * place it shows.
 */

import { useSyncExternalStore } from 'react';

import { presentationAttributes } from './platform/attributes';
import type { ShownTheme } from './platform/contract';
import { resolvePresentation } from './platform/resolvePresentation';
import { officialTheme, readChoice, themeChoice } from './registry';
import { studioFrame } from './studioFrame';
import { changeTheme } from './themeTransition';

export interface ShownThemes {
    app: ShownTheme;
    dashboard?: ShownTheme;
}

/**
 * The last theme of the application, on this device. `index.html` reads it before anything is
 * painted, so the page opens in its colours; the application, before it knows who is there.
 */
const MEMORY = 'tesserafin.theme';

function remember(theme: ShownTheme): void {
    if (studioFrame) return;
    const { id, mode, background, auto, css, presentation, text } = theme;
    // The application holds the rest of an official theme.
    const own = css === undefined ? undefined : { css, presentation, text };
    try {
        localStorage.setItem(
            MEMORY,
            JSON.stringify({ id, mode, background, auto, ...own })
        );
    } catch {
        // The next start opens in the theme before this one.
    }
}

function remembered(): ShownTheme {
    try {
        const theme = JSON.parse(localStorage.getItem(MEMORY) ?? '{}');
        const choice = themeChoice(
            String(theme.id),
            theme.auto ? 'auto' : theme.mode
        );
        return theme.css && !readChoice(choice) ? theme : officialTheme(choice);
    } catch {
        return officialTheme();
    }
}

let shown: ShownThemes = { app: remembered() };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** Shows these themes from now on, and releases the ones they replace. */
export function showThemes(next: ShownThemes): void {
    const { app, dashboard } = shown;
    if (app === next.app && dashboard === next.dashboard) return;
    shown = next;
    if (app !== next.app) remember(next.app);
    changeTheme(() => {
        for (const listener of [...listeners]) listener();
        for (const theme of new Set([app, dashboard])) {
            if (theme !== shown.app && theme !== shown.dashboard)
                theme?.release?.();
        }
    });
}

export const useShownTheme = (place: keyof ShownThemes): ShownTheme =>
    useSyncExternalStore(subscribe, () => shown[place] ?? shown.app);

/**
 * Writes a theme on the document. Its colours, type and choices are attributes that the stylesheets
 * answer to, so changing them repaints the page without rendering it again.
 */
export function drawTheme(theme: ShownTheme, page: Document = document): void {
    const root = page.documentElement;
    const attributes = {
        'data-rf-theme': theme.id,
        'data-rf-mode': theme.mode,
        ...presentationAttributes(resolvePresentation(theme))
    };
    for (const [name, value] of Object.entries(attributes))
        root.setAttribute(name, value);

    // Before the stylesheets of the application, where those of the official themes are.
    const style = page.getElementById('rf-theme');
    if (style)
        style.textContent = [theme.packageCss, theme.css]
            .filter(Boolean)
            .join('\n');

    page.querySelector('meta[name="theme-color"]')?.setAttribute(
        'content',
        theme.background
    );
}
