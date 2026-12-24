/**
 * Two users of one server, each with their own count, cover and items for the same pack. The page shows
 * what the server answered to its user, and nothing it worked out itself.
 */

import { expect, test } from '../support/test';
import {
    PAGE,
    cardSubtitles,
    cardTitles,
    openList,
    sel,
    settled
} from './support/harness';
import { OTHER_MANAGER, otherPacks, servePacks } from './support/packs';

test('each context renders its own projection, and nothing of the other', async ({
    page: a,
    browser,
    serve
}) => {
    const contextB = await browser.newContext();
    const b = await contextB.newPage();
    await servePacks(serve);
    await servePacks(serve, {
        on: b,
        user: OTHER_MANAGER,
        packs: otherPacks()
    });

    for (const page of [a, b]) {
        await openList(page);
        await settled(page);
    }

    // --- the lists differ, exactly as authored -------------------------------------------------
    expect(await cardTitles(a)).toEqual([
        'Weeknights',
        'Archive',
        'Nothing yet'
    ]);
    expect(await cardTitles(b)).toEqual(['Weeknights', 'B only']);

    // `pack-archive` is not merely hidden in B's DOM — it is absent, which is how the M1 contract
    // expresses "wholly inaccessible".
    expect(await b.content()).not.toContain('pack-archive');
    expect(await b.content()).not.toContain('Nothing yet');
    // And B's own pack never appears in A's.
    expect(await a.content()).not.toContain('pack-solo');
    expect(await a.content()).not.toContain('B only');

    // --- the SHARED pack is projected differently for each ------------------------------------
    const countsA = await cardSubtitles(a);
    const countsB = await cardSubtitles(b);
    expect(countsA[0]).toContain('9');
    expect(countsB[0]).toContain('2');
    // Neither context shows a raw membership count belonging to the other.
    expect(countsB[0]).not.toContain('9');
    expect(countsA[0]).not.toContain('2');

    // Representative artwork is the server's choice per user, and each card asked only for its own.
    const artA = await a
        .locator(`${PAGE} [data-rf-slot="media-card"]`)
        .nth(0)
        .locator('img')
        .getAttribute('src');
    const artB = await b
        .locator(`${PAGE} [data-rf-slot="media-card"]`)
        .nth(0)
        .locator('img')
        .getAttribute('src');
    expect(artA).toContain('/Items/movie-1/Images');
    expect(artB).toContain('/Items/book-1/Images');
    expect(await b.content()).not.toContain('movie-1');

    // --- the shared pack's DETAIL route, in both contexts ---------------------------------------
    for (const page of [a, b]) {
        await page.goto('/#/contentpacks/pack-weeknights');
        await page.waitForSelector(`${PAGE} ${sel('pack-name')}`, {
            timeout: 45_000
        });
        await settled(page);
    }

    await expect(a.locator(sel('pack-count'))).toContainText('9');
    await expect(b.locator(sel('pack-count'))).toContainText('2');
    expect(await cardTitles(a)).toEqual([
        'Fixture Movie',
        'Episode 1',
        'Fixture Album',
        'Fixture Book'
    ]);
    expect(await cardTitles(b)).toEqual(['Fixture Book']);

    // No placeholder, no hidden node, no artwork from A's page anywhere in B's document.
    const bHtml = await b.content();
    for (const leaked of ['Fixture Movie', 'Episode 1', 'Fixture Album']) {
        expect(bHtml).not.toContain(leaked);
    }

    // --- an entirely inaccessible pack, reached by its URL --------------------------------------
    await b.goto('/#/contentpacks/pack-archive');
    await b.waitForSelector(PAGE, { timeout: 45_000 });
    await settled(b);
    // A 404 is "absent OR wholly inaccessible", deliberately indistinguishable. The surface says
    // the one thing it is entitled to say, and offers no retry.
    await expect(b.locator('[data-rf-slot="state-empty"]')).toBeVisible();
    await expect(b.locator(sel('pack-name'))).toHaveCount(0);
    expect(await b.content()).not.toContain('Archive');

    await contextB.close();
});
