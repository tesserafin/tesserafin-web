/**
 * Where each page was scrolled to when one left it, by entry of the history. A page one comes back to
 * is painted there; a new one starts at the top.
 */

const MAX_ENTRIES = 50;

const positions = new Map<string, number>();

const entryKey = (): string =>
    window.navigation?.currentEntry?.key ?? window.history.state?.key ?? '';

let entry = entryKey();

/** The history has moved, and the window still shows the page before. */
export function rememberPosition(): void {
    positions.delete(entry);
    positions.set(entry, window.scrollY);
    if (positions.size > MAX_ENTRIES)
        positions.delete(positions.keys().next().value!);
    entry = entryKey();
}

export const latestPosition = (): number => positions.get(entry) ?? 0;
