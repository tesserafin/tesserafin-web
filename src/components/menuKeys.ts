import focusManager from './focusManager';

/** What a key does in a menu: the focus goes from entry to entry, and nowhere else. False if it is not for the menu. */
export function moveInMenu(key: string, menu: Element): boolean {
    const entries = [
        ...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')
    ];
    const at = entries.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;

    switch (key) {
        case 'ArrowDown':
        case 'Down':
            next = entries[(at + 1) % entries.length];
            break;
        case 'ArrowUp':
        case 'Up':
            next = entries.at(Math.max(at, 0) - 1);
            break;
        case 'Home':
            next = entries[0];
            break;
        case 'End':
            next = entries.at(-1);
            break;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'Tab':
            // Nothing beside the list to go to; what is behind must not see these either.
            break;
        default:
            return false;
    }

    if (next) focusManager.focus(next);
    return true;
}
