/**
 * The themes of the page: the application's, and the dashboard's when it has one of its own.
 * `chosenTheme.ts` decides which they are, and the root of the application draws the one of the
 * place it shows.
 */

import { useSyncExternalStore } from 'react';

import { presentationAttributes } from './platform/attributes';
import type { ShownTheme } from './platform/contract';
import { resolvePresentation } from './platform/resolvePresentation';
import { officialTheme } from './registry';

export interface ShownThemes {
    app: ShownTheme;
    dashboard?: ShownTheme;
}

const STYLE_ID = 'rf-theme';

let shown: ShownThemes = { app: officialTheme() };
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
    for (const listener of [...listeners]) listener();
    for (const theme of new Set([app, dashboard])) {
        if (theme !== next.app && theme !== next.dashboard) theme?.release?.();
    }
}

export const useShownTheme = (place: keyof ShownThemes): ShownTheme =>
    useSyncExternalStore(subscribe, () => shown[place] ?? shown.app);

/**
 * Writes a theme on the document. Its colours, type and choices are attributes that the stylesheets
 * answer to, so changing them repaints the page without rendering it again.
 */
export function drawTheme(theme: ShownTheme): void {
    const root = document.documentElement;
    let style = document.getElementById(STYLE_ID);
    if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        document.head.append(style);
    }
    style.textContent = theme.css ?? '';

    const attributes = {
        'data-rf-theme': theme.id,
        'data-rf-mode': theme.mode,
        ...presentationAttributes(resolvePresentation(theme))
    };
    for (const [name, value] of Object.entries(attributes))
        root.setAttribute(name, value);

    // The browser's own bar takes the colour of the page.
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
            'content',
            getComputedStyle(root).getPropertyValue('--rf-color-background')
        );
}
