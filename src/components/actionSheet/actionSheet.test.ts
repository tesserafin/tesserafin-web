import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../layoutManager', () => ({ default: { tv: false } }));
vi.mock('../focusManager', () => ({
    default: { focus: (entry: HTMLElement) => entry.focus() }
}));
vi.mock('../../scripts/inputManager', () => ({ default: {} }));
vi.mock('../dialogHelper/dialogHelper', () => ({
    default: {
        createDialog: () => document.createElement('div'),
        open: (menu: HTMLElement) => document.body.append(menu),
        close: (menu: HTMLElement) => menu.dispatchEvent(new Event('close'))
    }
}));

import { show } from './actionSheet';

const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
const entries = () =>
    [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].map(
        (entry) => [entry.textContent, entry.ariaChecked]
    );
const press = (code: string) => {
    const event = new KeyboardEvent('keydown', {
        code,
        bubbles: true,
        cancelable: true
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
};

afterEach(() => document.body.replaceChildren());

describe('a menu of the older pages', () => {
    it('says what it is, and what is chosen in it', () => {
        void show({
            items: [
                { id: 'a', name: 'Name' },
                { id: 'b', name: 'Date', selected: true }
            ]
        });
        expect(menu()?.dataset.rfSlot).toBe('menu');
        expect(entries()).toEqual([
            ['Name', 'false'],
            ['Date', 'true']
        ]);
        expect(
            document.querySelector('[autofocus]')?.getAttribute('data-id')
        ).toBe('b');
    });

    it('is a list of commands when nothing in it is a choice', () => {
        void show({ items: [{ id: 'a', name: 'Play' }] });
        expect(entries()).toEqual([['Play', null]]);
    });

    it('is moved through with the arrows, which the page behind does not see', () => {
        const behind = vi.fn();
        document.addEventListener('keydown', behind);
        void show({
            items: [
                { id: 'a', name: 'Play' },
                { divider: true },
                { id: 'b', name: 'Shuffle' },
                { id: 'c', name: 'Delete' }
            ]
        });
        const at = () => document.activeElement?.getAttribute('data-id');
        document.querySelector<HTMLElement>('[data-id="a"]')?.focus();
        for (const [key, expected] of [
            ['ArrowDown', 'b'],
            ['End', 'c'],
            ['ArrowDown', 'a'],
            ['ArrowUp', 'c'],
            ['Home', 'a'],
            ['Tab', 'a']
        ]) {
            expect(press(key).defaultPrevented).toBe(true);
            expect(at()).toBe(expected);
        }
        expect(behind).not.toHaveBeenCalled();
        press('Escape');
        expect(behind).toHaveBeenCalledOnce();
        document.removeEventListener('keydown', behind);
    });

    it('answers with the entry one chooses', async () => {
        const answer = show({
            items: [
                { id: 'a', name: 'Play' },
                { id: 'b', name: 'Shuffle' }
            ]
        });
        document.querySelector<HTMLElement>('[data-id="b"]')?.click();
        await expect(answer).resolves.toBe('b');
    });
});
