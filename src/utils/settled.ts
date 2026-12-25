/**
 * Once an element stands still: at once, where the theme or the person wants nothing to move. A
 * theme draws how things come and go, so no script knows how long it takes.
 */
export async function settled(element: Element): Promise<void> {
    await Promise.allSettled(
        (element.getAnimations?.() ?? []).map(({ finished }) => finished)
    );
}
