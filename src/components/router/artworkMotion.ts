/**
 * The artwork one opens goes along: the picture of the card becomes that of the item's page, and
 * goes back to its card. Both carry one `view-transition-name`, given just before the browser takes
 * its pictures, since an item may have several cards on a page. Drawn by `pageTransition.scss`.
 */
import { isMotionReduced } from 'themes/motionChoice';
import type { Location } from 'react-router-dom';

const NAME = 'rf-artwork';
const POSTER = '[data-detail-image="poster"]';

type Address = Pick<Location, 'pathname' | 'search'>;

/** Which item an address shows on a page of its own. */
const itemOf = ({ pathname, search }: Address) =>
    pathname === '/details' ? new URLSearchParams(search).get('id') : null;

let pressed: Element | null = null;
let named: HTMLElement | undefined;
/** What the page that arrives has to find. */
let awaited: (() => HTMLElement | undefined) | undefined;

const isInWindow = (element: Element) => {
    const { top, bottom, left, right } = element.getBoundingClientRect();
    return (
        bottom > 0 &&
        right > left &&
        top < window.innerHeight &&
        left < window.innerWidth &&
        right > 0
    );
};

function name(element: HTMLElement | undefined): boolean {
    named?.style.removeProperty('view-transition-name');
    named = element && isInWindow(element) ? element : undefined;
    named?.style.setProperty('view-transition-name', NAME);
    return named !== undefined;
}

const poster = () => document.querySelector<HTMLElement>(POSTER) ?? undefined;

/** The artwork of an item's card: the one that was pressed, or the first in sight. */
function artwork(id: string): HTMLElement | undefined {
    const cards = [
        ...document.querySelectorAll('[data-rf-slot="media-card"]')
    ].filter((card) =>
        (card.matches('a') ? card : card.querySelector('a'))
            ?.getAttribute('href')
            ?.includes(`id=${id}`)
    );
    const card =
        cards.find((one) => pressed && one.contains(pressed)) ??
        cards.find(isInWindow);
    return (
        card?.querySelector<HTMLElement>('.rf-media-card__image-wrap') ??
        undefined
    );
}

const isStill = () =>
    document.documentElement.dataset.rfMotionArtwork !== 'carry' ||
    isMotionReduced();

/** The page still shows `from`. Nothing goes along to a page that is `apart`, nor back from it. */
export function takeArtwork(from: Address, to: Address, apart = false): void {
    const [left, opened] = [itemOf(from), itemOf(to)];
    awaited = undefined;
    if (apart || isStill() || (!left && !opened)) name(undefined);
    else if (opened) {
        if (name(artwork(opened))) awaited = poster;
    } else if (name(poster())) awaited = () => artwork(left!);
}

/** The page shows where one went. */
export function placeArtwork(): void {
    if (!awaited) return;
    name(awaited());
    awaited = undefined;
}

document.addEventListener(
    'click',
    ({ target }) => {
        pressed = target instanceof Element ? target : null;
    },
    { capture: true }
);
