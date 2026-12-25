import { CARD_LINK } from 'apps/modern/utils/mediaCardNavigation';

const SHELF =
    ':is([data-rf-slot="media-shelf"], [data-rf-slot="media-grid"])[id]';
const SCROLLER = '.rf-media-shelf__scroller';

export interface HomeReturnPosition {
    y: number;
    rows: Record<string, number>;
    shelf: string;
    shelfIndex: number;
    href: string;
    cardIndex: number;
}

// Session-local and bounded. No account data/URLs are written to browser storage.
const positions = new Map<string, HomeReturnPosition>();
const MAX_POSITIONS = 20;

export const homeReturnKey = (server: string, user: string, entry: string) =>
    JSON.stringify([server, user, entry]);

export function rememberHomePosition(
    key: string,
    root: HTMLElement,
    card: HTMLAnchorElement
) {
    const shelves = [...root.querySelectorAll<HTMLElement>(SHELF)];
    const shelf = card.closest<HTMLElement>(SHELF);
    if (!shelf) return;
    const rows: Record<string, number> = {};
    for (const row of shelves) {
        rows[row.id] =
            row.querySelector<HTMLElement>(SCROLLER)?.scrollLeft ?? 0;
    }
    positions.delete(key);
    positions.set(key, {
        y: window.scrollY,
        rows,
        shelf: shelf.id,
        shelfIndex: shelves.indexOf(shelf),
        href: card.getAttribute('href')!,
        cardIndex: [...shelf.querySelectorAll(CARD_LINK)].indexOf(card)
    });
    if (positions.size > MAX_POSITIONS)
        positions.delete(positions.keys().next().value!);
}

export const readHomePosition = (key: string) => positions.get(key);
export const forgetHomePosition = (key: string) => positions.delete(key);

/** The page and its rows, scrolled where they were left. */
export function scrollToHomePosition(
    root: HTMLElement,
    saved: HomeReturnPosition
) {
    for (const shelf of root.querySelectorAll<HTMLElement>(SHELF)) {
        const scroller = shelf.querySelector<HTMLElement>(SCROLLER);
        if (scroller && saved.rows[shelf.id] !== undefined) {
            scroller.scrollTo({
                left: saved.rows[shelf.id],
                behavior: 'instant'
            });
        }
    }
    window.scrollTo({ top: saved.y, behavior: 'instant' });
}

export function restoreHomePosition(
    root: HTMLElement,
    saved: HomeReturnPosition
) {
    scrollToHomePosition(root, saved);
    const shelves = [...root.querySelectorAll<HTMLElement>(SHELF)];
    // Stable section identity survives reordering/translations; href disambiguates duplicate titles.
    const shelf =
        shelves.find((row) => row.id === saved.shelf) ??
        shelves[Math.min(saved.shelfIndex, shelves.length - 1)];
    const cards = [
        ...(shelf?.querySelectorAll<HTMLAnchorElement>(CARD_LINK) ?? [])
    ];
    const opened = cards.find(
        (card) => card.getAttribute('href') === saved.href
    );
    const target = opened ?? cards[Math.min(saved.cardIndex, cards.length - 1)];
    target?.focus({ preventScroll: true });
    // The opened card is where the viewer left it, be it in part; one that takes its place, after a
    // row or a card has gone, comes whole into sight.
    const card = target?.closest('[data-rf-slot="media-card"]');
    const box = card?.getBoundingClientRect();
    if (!box) return;
    const [across, down] = opened ? [box.width, box.height] : [0, 0];
    if (
        box.top < -down ||
        box.bottom > window.innerHeight + down ||
        box.left < -across ||
        box.right > window.innerWidth + across
    ) {
        card?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
            behavior: 'instant'
        });
    }
}
