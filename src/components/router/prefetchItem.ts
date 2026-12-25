/**
 * What a link to an item will show is asked for as soon as one seems about to open it: the page then
 * arrives complete, without a loading state in between.
 */

/** How long one stays on a link before it counts, in ms: crossing a shelf asks for nothing. */
const HESITATION = 90;

let timer: ReturnType<typeof setTimeout> | undefined;

const linkOf = ({ target }: Event) =>
    target instanceof Element
        ? target.closest<HTMLAnchorElement>('a[href*="#/details?"]')?.hash
        : undefined;

async function prefetch(hash: string): Promise<void> {
    const { prefetchItemDetails } = await import(
        'apps/modern/features/details/prefetch'
    );
    await prefetchItemDetails(new URLSearchParams(hash.split('?')[1]));
}

/** Nothing waits for it: whatever fails here is asked again, and reported, by the page. */
const start = (hash: string) => {
    prefetch(hash).catch(() => undefined);
};

function onApproach(event: Event): void {
    clearTimeout(timer);
    const hash = linkOf(event);
    if (hash) timer = setTimeout(start, HESITATION, hash);
}

function onPress(event: Event): void {
    clearTimeout(timer);
    const hash = linkOf(event);
    if (hash) start(hash);
}

export function watchLinks(): () => void {
    const options = { capture: true, passive: true };
    document.addEventListener('pointerover', onApproach, options);
    document.addEventListener('focusin', onApproach, options);
    document.addEventListener('pointerdown', onPress, options);
    return () => {
        clearTimeout(timer);
        document.removeEventListener('pointerover', onApproach, options);
        document.removeEventListener('focusin', onApproach, options);
        document.removeEventListener('pointerdown', onPress, options);
    };
}
