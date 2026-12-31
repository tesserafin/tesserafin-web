import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Book, Sheet } from './book';
import { sheetSections } from './book';
import { openComic } from './openComic';
import { SheetView } from './SheetView';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

const PAGES = 60;

const sheetOf = (index: number): Sheet => {
    const element = document.createElement('div');
    element.textContent = `page ${index}`;
    return { element, width: 700, height: 1000 };
};

/** A book whose pages come when they are told to. */
function openSlowBook() {
    const asked = new Map<
        number,
        { arrive: () => void; fail: () => void; times: number }
    >();
    const view = new SheetView();
    view.open({
        sections: sheetSections(PAGES),
        dir: 'ltr',
        loadSheet: (index: number) =>
            new Promise<Sheet>((resolve, reject) => {
                asked.set(index, {
                    arrive: () => resolve(sheetOf(index)),
                    fail: () => reject(new Error('no network')),
                    times: (asked.get(index)?.times ?? 0) + 1
                });
            })
    } as unknown as Book);
    const places: number[][] = [];
    view.addEventListener('relocate', (event) => {
        const { index, last } = (event as CustomEvent).detail;
        places.push([index, last]);
    });
    const arrive = async (...indexes: number[]) => {
        for (const index of indexes) {
            await vi.waitFor(() => expect(asked.has(index)).toBe(true));
            asked.get(index)?.arrive();
        }
    };
    return { view, asked, places, arrive };
}

describe('the pages of a comic or a PDF', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                disconnect() {}
            }
        );
        vi.spyOn(SheetView.prototype, 'getBoundingClientRect').mockReturnValue({
            width: 1600,
            height: 900
        } as DOMRect);
        SheetView.prototype.scrollTo = () => undefined;
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('stays where one went last, whichever page comes first', async () => {
        const { view, places, arrive } = openSlowBook();
        const first = view.goTo({ index: 10 });
        const last = view.goTo({ index: 50 });

        await arrive(49, 50);
        await last;
        await arrive(9, 10);
        await first;

        expect(places).toEqual([[49, 50]]);
    });

    it('asks again for a page that did not come', async () => {
        const { view, asked, arrive } = openSlowBook();
        const going = view.goTo({ index: 0 });
        await vi.waitFor(() => expect(asked.has(0)).toBe(true));
        asked.get(0)?.fail();
        await going;
        expect(view.textContent).toContain('BookPageMissing');

        const next = view.next();
        await arrive(1, 2);
        await next;
        const back = view.prev();
        await vi.waitFor(() => expect(asked.get(0)?.times).toBe(2));
        await arrive(0);
        await back;

        expect(view.textContent).toBe('page 0');
    });

    it('are read without what the comic says of itself, if that is damaged', async () => {
        const comic = await openComic({
            names: ['1.png', '2.png', 'ComicInfo.xml'],
            loadText: () => Promise.reject(new Error('damaged')),
            loadBlob: () => null
        });

        expect(comic?.sections).toHaveLength(2);
        expect(comic?.dir).toBe('ltr');
    });
});
