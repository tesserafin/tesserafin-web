import { flushSync } from 'react-dom';

import { isMotionReduced } from './motionChoice';
import { studioFrame } from './studioFrame';

import './themeTransition.scss';

const CHANGING = 'data-rf-changing-theme';
/** How long the picture of the last theme may wait for the fonts of the next one, in ms. */
const PATIENCE = 250;

/**
 * Nobody sees the first theme arrive, and nobody who asked for less motion sees any. What is edited
 * in the Studio answers at once.
 */
const isStill = () =>
    !document.startViewTransition ||
    studioFrame !== null ||
    document.visibilityState !== 'visible' ||
    document.querySelector('[data-rf-slot="splash"]') !== null ||
    isMotionReduced();

/** Draws another theme with `draw`, from a picture of the last one to the live page. */
export function changeTheme(draw: () => void): void {
    if (isStill()) {
        draw();
        return;
    }
    const root = document.documentElement;
    root.setAttribute(CHANGING, '');
    const { ready, finished } = document.startViewTransition(async () => {
        flushSync(draw);
        // The browser asks for a font once something is written in it.
        root.getBoundingClientRect();
        await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, PATIENCE))
        ]);
    });
    // Skipped: the theme is there all the same.
    ready.catch(() => undefined);
    finished.finally(() => root.removeAttribute(CHANGING));
}
