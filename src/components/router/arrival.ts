import layoutManager from 'components/layoutManager';

/** How long the heading of a page may take to come: it can be the name of something on the server. */
const PATIENCE_MS = 10_000;

let hasArrivedOnce = false;

/** A heading has the focus only because a page has just been opened. */
export const isArrival = (target: EventTarget | null): boolean =>
    target instanceof HTMLHeadingElement;

/**
 * Takes the focus to the heading of a page that has just been opened, so that a screen reader says where
 * one is, and the next Tab goes into the page. Without it the focus stays on a link of the page before,
 * or nowhere. The browser itself announces the first page, and a television has its own first place.
 * @returns What to call when the page is left.
 */
export function arriveAt(page: HTMLElement): () => void {
    const isFirst = !hasArrivedOnce;
    hasArrivedOnce = true;
    if (isFirst || layoutManager.tv) return () => undefined;

    const arrive = () => {
        const { activeElement } = document;
        // The page has a better place for it.
        if (page.contains(activeElement) && !isArrival(activeElement))
            return true;
        for (const heading of page.querySelectorAll('h1')) {
            heading.tabIndex = -1;
            // One that has another text since is said again.
            heading.blur();
            heading.focus({ preventScroll: true });
            // It does not take the focus while something hides it.
            if (document.activeElement === heading) return true;
        }
        return false;
    };
    if (arrive()) return () => undefined;

    const observer = new MutationObserver(() => {
        if (arrive()) stop();
    });
    const waiting = new AbortController();
    const stop = () => {
        observer.disconnect();
        clearTimeout(timer);
        waiting.abort();
    };
    const timer = setTimeout(stop, PATIENCE_MS);
    // From there on, the focus is where the viewer wants it.
    for (const act of ['keydown', 'pointerdown']) {
        document.addEventListener(act, stop, {
            capture: true,
            signal: waiting.signal
        });
    }
    observer.observe(page, {
        childList: true,
        subtree: true,
        attributeFilter: ['class', 'hidden', 'style']
    });
    return stop;
}
