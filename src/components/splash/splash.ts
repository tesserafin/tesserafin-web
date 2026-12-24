/**
 * The splash of `index.html` covers the application while it starts. It leaves when the first page has
 * what its first screen shows, so the application appears at once: in its theme, fonts and pictures
 * included.
 */

import { queryClient } from 'utils/query/queryClient';

import './splash.scss';

/** How long the first page may take to complete, in ms. After that it shows what it has. */
const PATIENCE = 800;
/** A theme draws the exit as it likes, as long as the splash does leave. */
const LONGEST_EXIT = 2000;

const nextFrame = () => new Promise(requestAnimationFrame);

function isInWindow(image: HTMLImageElement): boolean {
    const { top, left, bottom, right } = image.getBoundingClientRect();
    return (
        bottom > 0 &&
        right > 0 &&
        top < window.innerHeight &&
        left < window.innerWidth
    );
}

const isComplete = () =>
    document.fonts.status === 'loaded' &&
    queryClient.isFetching({
        predicate: ({ state }) => state.data === undefined
    }) === 0 &&
    [...document.images].every((image) => image.complete || !isInWindow(image));

async function firstPageComplete(): Promise<void> {
    const limit = performance.now() + PATIENCE;
    // What arrives asks for more: an answer for its pictures, a title for its font.
    let calm = 0;
    while (calm < 3 && performance.now() < limit) {
        await nextFrame();
        calm = isComplete() ? calm + 1 : 0;
    }
}

async function leave(splash: Element): Promise<void> {
    await firstPageComplete();
    splash.setAttribute('data-rf-leaving', '');
    await Promise.race([
        Promise.allSettled(
            splash
                .getAnimations({ subtree: true })
                .map(({ finished }) => finished)
        ),
        new Promise((resolve) => setTimeout(resolve, LONGEST_EXIT))
    ]);
    splash.remove();
}

/** Lets the splash go with the first page the application shows, whichever it is. */
export function uncoverFirstPage(): void {
    const splash = document.querySelector('[data-rf-slot="splash"]');
    if (splash)
        document.addEventListener('viewshow', () => leave(splash), {
            once: true
        });
}
