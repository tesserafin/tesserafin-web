/**
 * The page of an item in the production build. `tests/itemDetails` says what it shows and asks for each
 * kind of item; this checks what takes a browser: delivery, keyboard and links.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Page } from '@playwright/test';

import { MOVIE, SEASON, SEQUEL, SERIES, itemAnswers } from '../support/items';
import { quiet } from '../support/quiet';
import { list, reply } from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { PAGE, openItem } from './support/item';

const serveItems = (serve: Serve) => serve({ answers: [itemAnswers()] });

const options = (page: Page, name: string) =>
    page.locator(`${PAGE} [data-detail-select="${name}"] option`);
const action = (page: Page, name: string) =>
    page.locator(`${PAGE} [data-detail-action="${name}"]`).first();
const cards = (page: Page) =>
    page.locator(
        `${PAGE} [data-detail-section="listChildrenCollapsible"] :is(.rf-media-card__title, .rf-media-row__title)`
    );

test('a movie offers its versions, and the tracks of the chosen one', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    await openItem(page, MOVIE.Id);
    await expect(options(page, 'selectSource')).toHaveText([
        'Version A',
        'Version B'
    ]);
    const tracks = async () => {
        await expect(options(page, 'selectAudio')).toHaveText([
            'English AAC',
            'French AC3'
        ]);
        // The first choice is to have none.
        await expect(options(page, 'selectSubtitles')).toHaveCount(3);
    };
    await tracks();

    const versions = page.locator(
        `${PAGE} [data-detail-select="selectSource"]`
    );
    await versions.selectOption('movie-1-alt');
    await quiet(page);
    await expect(versions).toHaveValue('movie-1-alt');
    await tracks();
});

test('on a phone the actions are one row of pictures, under a Play as wide as the page', async ({
    page,
    serve
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await serveItems(serve);
    await openItem(page, MOVIE.Id);
    const tiles = page.locator(`${PAGE} [data-rf-slot="action-tile"]`);
    await expect(tiles.filter({ hasText: 'Favorite' })).toHaveAttribute(
        'aria-pressed',
        /true|false/
    );
    const boxes = await tiles.evaluateAll((all) =>
        all.map((tile) => Math.round(tile.getBoundingClientRect().top))
    );
    expect(boxes.length).toBeGreaterThan(3);
    expect(new Set(boxes).size).toBe(1);
    const play = await action(page, 'btnPlay').boundingBox();
    expect(play!.width).toBeGreaterThan(330);
});

test('the code of the page arrives when an item is opened, without the theme schema', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    const chunks: string[] = [];
    page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (/^\/details\..*\.(chunk\.js|css)$/.test(pathname))
            chunks.push(pathname);
    });
    await page.goto('/#/home');
    await page.waitForSelector('#indexPage');
    await quiet(page);
    expect(chunks).toEqual([]);

    await openItem(page, MOVIE.Id);
    expect(chunks).not.toEqual([]);
    for (const chunk of chunks) {
        const source = readFileSync(
            resolve(__dirname, `../../../dist${chunk}`),
            'utf8'
        );
        expect(source).not.toContain('additionalProperties');
        expect(source).not.toContain('contractVersion');
    }
});

for (const [name, question] of [
    ['btnPlaystate', 'POST /UserPlayedItems/movie-1'],
    ['btnUserRating', 'POST /UserFavoriteItems/movie-1']
])
    test(`${name} works with the keyboard alone`, async ({ page, serve }) => {
        const server = await serveItems(serve);
        await openItem(page, MOVIE.Id);
        await action(page, name).locator('button').press('Enter');
        await expect.poll(() => server.asked(question).length).toBe(1);
    });

test('the play button asks the server to play this item', async ({
    page,
    serve
}) => {
    const server = await serveItems(serve);
    // How a session goes on is for the playback suites.
    server.answer({
        'GET /Items/:id/Intros': list([]),
        'POST /Playback/Sessions': reply(503)
    });
    await openItem(page, MOVIE.Id);
    await action(page, 'btnPlay').click();
    await expect
        .poll(() => server.asked('POST /Playback/Sessions')[0]?.body)
        .toMatchObject({ ItemId: MOVIE.Id });
});

test('a film shows its saga, and leads to the next film and back', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    await openItem(page, MOVIE.Id);
    const saga = page.locator(`${PAGE} [data-detail-section="sagaSection"]`);
    await expect(saga.locator('.rf-media-card__title')).toHaveText([
        'Fixture Movie',
        'Fixture Sequel'
    ]);
    await expect(saga.locator('[rel="prev"]')).toHaveCount(0);

    await saga.locator('[rel="next"]').press('Enter');
    await expect(
        page.locator(`${PAGE} [data-detail-section="nameContainer"] h1`)
    ).toHaveText(SEQUEL.Name);
    await expect(saga.locator('[rel="next"]')).toHaveCount(0);
    await expect(saga.locator('[rel="prev"]')).toHaveText(
        'Previous: Fixture Movie'
    );
});

test('a series shows its seasons, and a season its episodes', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    await openItem(page, SERIES.Id);
    await expect(cards(page)).toHaveText(['Season 1']);
    await openItem(page, SEASON.Id);
    await expect(cards(page)).toHaveText([
        'Episode 1',
        'Episode 2',
        'Episode 3'
    ]);
});

test('a season opens an episode, which leads back to its season and its series', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    await openItem(page, SEASON.Id);
    await cards(page).first().click();
    const name = page.locator(`${PAGE} [data-detail-section="nameContainer"]`);
    const title = name.locator('h1');
    await expect(page).toHaveURL(/id=episode-1/);
    await expect(title).toHaveText('1. Episode 1');
    await name.getByRole('link', { name: 'Season 1' }).click();
    await expect(title).toHaveText('Season 1');
    await name.getByRole('link', { name: 'Fixture Series' }).click();
    await expect(title).toHaveText('Fixture Series');
});

test('an address without an item ends in an error, not in a spinner', async ({
    page,
    serve
}) => {
    await serveItems(serve);
    await page.goto('/#/details?nonsense=1');
    await expect(page.locator('[data-rf-slot="state-error"]')).toBeVisible({
        timeout: 30_000
    });
    await expect(page.locator('[data-rf-slot="state-loading"]')).toHaveCount(0);
});
