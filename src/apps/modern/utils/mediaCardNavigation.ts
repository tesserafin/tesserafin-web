/** The one link of a card that takes the focus: the card itself, or its title when it has buttons. */
export const CARD_LINK =
    ':is(a[data-rf-slot="media-card"], a.rf-media-card__link)[href]';

/** The box a card is drawn in, whatever it holds. */
export const CARD_BOX = '[data-rf-slot="media-card"]';

/** The link of the card that an element is in, or that it is. */
export const cardLinkOf = (element: Element | null | undefined) => {
    const box = element?.closest(CARD_BOX);
    return box?.matches(CARD_LINK)
        ? (box as HTMLAnchorElement)
        : box?.querySelector<HTMLAnchorElement>(CARD_LINK);
};

/**
 * The media card a plain left click is about to open, or nothing when the browser should handle the
 * click: modified and new-tab clicks stay native, as do links outside the hash router.
 */
export function plainCardNavigation(event: MouseEvent, container: HTMLElement) {
    if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
    )
        return undefined;
    const pressed = event.target as Element | null;
    const card =
        pressed?.closest<HTMLAnchorElement>(CARD_LINK) ??
        pressed
            ?.closest('a.rf-media-card__image-wrap')
            ?.parentElement?.querySelector<HTMLAnchorElement>(CARD_LINK);
    const href = card?.getAttribute('href');
    if (
        !card ||
        !container.contains(card) ||
        !href?.startsWith('#/') ||
        (card.target && card.target !== '_self') ||
        card.hasAttribute('download')
    )
        return undefined;
    return { card, href };
}
