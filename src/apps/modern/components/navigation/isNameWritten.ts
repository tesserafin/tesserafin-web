import type { Presentation } from 'themes/platform/contract';

type Navigation = Presentation['navigation'];

/** Whether a theme writes the name of a destination, or leaves it to a tooltip. */
export function isNameWritten(
    { items, place }: Pick<Navigation, 'items' | 'place'>,
    current = false
): boolean {
    if (items === 'pictures') return false;
    // A column opens on the names; a header has no room to.
    if (items === 'current' || (items === 'unfold' && place === 'header')) {
        return current;
    }
    return true;
}
