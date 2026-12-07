import { type RefObject, useEffect } from 'react';

import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';

/** How long a page may take to render its first focusable element before the hook gives up. */
const SETTLE_TIMEOUT_MS = 5000;

/**
 * On a television, put focus inside the page each time the route changes.
 *
 * A remote has no pointer: with nothing focused the first arrow press lands on whatever comes first
 * in the document (the app bar), and after a navigation the focus stays on the link that was
 * activated, outside the page that just opened. The legacy shell's view manager did this on every
 * view; modern pages render asynchronously, so the hook waits for the first focusable element to
 * appear in `main` and stops as soon as the person presses a key or focus already sits in the page.
 */
export function useTvAutoFocus(
    mainRef: RefObject<HTMLElement | null>,
    routeKey: string
) {
    useEffect(() => {
        const main = mainRef.current;
        if (!layoutManager.tv || !main) return;

        let done = false;
        const stop = () => {
            done = true;
            observer.disconnect();
            window.clearTimeout(timeout);
            window.removeEventListener('keydown', stop, true);
        };
        const tryFocus = () => {
            if (done) return;
            const active = document.activeElement;
            if (active && active !== document.body && main.contains(active)) {
                stop();
                return;
            }
            if (focusManager.autoFocus(main, true)) stop();
        };

        const observer = new MutationObserver(tryFocus);
        const timeout = window.setTimeout(stop, SETTLE_TIMEOUT_MS);
        window.addEventListener('keydown', stop, true);
        observer.observe(main, { childList: true, subtree: true });
        tryFocus();

        return stop;
    }, [mainRef, routeKey]);
}
