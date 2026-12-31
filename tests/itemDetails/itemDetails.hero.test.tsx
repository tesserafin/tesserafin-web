/**
 * A theme also chooses how the artwork is laid out. The item and the viewer decide first whether
 * there is a backdrop at all, and the rest of the page does not depend on it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ItemDetailsRecipe } from '../../src/themes/platform/contract';
import { VOCABULARY } from '../../src/themes/platform/vocabulary';
import {
    actionsOf,
    imagesOf,
    type MountOptions,
    mountItem,
    sectionsOf
} from './support/harness';
import { calls } from './support/outside';

const HEROES = Object.keys(
    VOCABULARY.fields.page.fields.itemDetails.fields.hero.options
) as ItemDetailsRecipe['hero'][];

const viewer = vi.hoisted(() => ({ wantsBackdrops: true }));
vi.mock('../../src/scripts/settings/userSettings', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('../../src/scripts/settings/userSettings')
    >()),
    detailsBanner: () => viewer.wantsBackdrops
}));
afterEach(() => {
    viewer.wantsBackdrops = true;
});

const ALL_ARTWORK = {
    ImageTags: { Primary: 'p1', Logo: 'l1' },
    BackdropImageTags: ['b1']
};

const mountWith = async (
    hero: ItemDetailsRecipe['hero'],
    item: Record<string, unknown>,
    kind = 'movie',
    options: MountOptions = {}
) => {
    const { view } = await mountItem(kind, {
        ...options,
        item,
        presentation: { page: { itemDetails: { hero } } }
    });
    return view;
};

const layoutOf = (view: HTMLElement) =>
    view.querySelector<HTMLElement>('.rf-item-details')?.dataset.rfHero;

describe.each([
    ['all its artwork', ALL_ARTWORK],
    ['no backdrop', { ...ALL_ARTWORK, BackdropImageTags: [] }],
    ['no logo', { ...ALL_ARTWORK, ImageTags: { Primary: 'p1' } }],
    ['no artwork', { ImageTags: {}, BackdropImageTags: [] }]
])('an item with %s', (_name, item) => {
    it('keeps its poster, sections, actions and image addresses in every layout', async () => {
        const pages = [];
        for (const hero of HEROES) {
            const view = await mountWith(hero, item);
            const poster = view.querySelector('[data-detail-image="poster"]');
            pages.push({
                poster: poster?.querySelector('img') ? 'image' : 'placeholder',
                sections: sectionsOf(view),
                actions: actionsOf(view),
                // The addresses, not how often the page was drawn before its answers had all come.
                images: new Set(
                    calls
                        .filter(({ target }) => target === 'getScaledImageUrl')
                        .map(({ args }) => JSON.stringify(args))
                ),
                focusable: [
                    ...view.querySelectorAll('a[href], button, select')
                ].map((element) => element.outerHTML.slice(0, 80))
            });
        }
        for (const page of pages) expect(page).toEqual(pages[0]);
        expect(pages[0].poster).toBe(
            'Primary' in item.ImageTags ? 'image' : 'placeholder'
        );
    });
});

it.each([
    ['backdrop', ['logo', 'poster', 'backdrop']],
    ['immersive', ['logo', 'poster', 'backdrop']],
    ['poster', ['logo', 'poster']],
    ['minimal', ['poster']]
] as const)('the "%s" layout draws %s', async (hero, images) => {
    const view = await mountWith(hero, ALL_ARTWORK);
    expect(imagesOf(view).sort()).toEqual([...images].sort());
    // Decoration only: the name of the item is what a screen reader gets.
    for (const image of view.querySelectorAll('[data-detail-image] img')) {
        expect(image.getAttribute('alt')).toBe('');
    }
    expect(
        view
            .querySelector('[data-detail-backdrop]')
            ?.getAttribute('aria-hidden') ?? 'true'
    ).toBe('true');
});

describe('the backdrop', () => {
    it.each(['person', 'book'])('is never the one of a %s', async (kind) => {
        for (const hero of HEROES) {
            const view = await mountWith(hero, ALL_ARTWORK, kind);
            expect(imagesOf(view), hero).not.toContain('backdrop');
            expect(imagesOf(view), hero).toContain('poster');
        }
    });

    it('stays away when the viewer turned backdrops off', async () => {
        viewer.wantsBackdrops = false;
        const view = await mountWith('backdrop', ALL_ARTWORK);
        expect(imagesOf(view)).not.toContain('backdrop');
    });

    it('is an empty layer for an item without one, where "immersive" becomes "poster"', async () => {
        const item = { ...ALL_ARTWORK, BackdropImageTags: [] };
        const layered = await mountWith('backdrop', item);
        const layer = layered.querySelector<HTMLElement>(
            '[data-detail-backdrop]'
        );
        expect(layer?.style.backgroundImage).toBe('');

        const immersive = await mountWith('immersive', item);
        expect(imagesOf(immersive)).not.toContain('backdrop');
        expect(layoutOf(immersive)).toBe('poster');
    });
});
