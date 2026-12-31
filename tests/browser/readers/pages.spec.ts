/**
 * Books made of pictures, in the production build: comics in every archive they come in, and PDF files.
 * Where they come from: `fixtures/make-pages.mts`.
 */
import type { Page } from '@playwright/test';

import { expectAccessible } from '../support/axe';
import { expect, test } from '../support/test';
import {
    chapter,
    command,
    line,
    open,
    read,
    reader,
    serveBook,
    shownPages
} from './support/book';

const place = (page: Page) => reader(page).locator('.rf-book__line > span');

/** The numbers the pictures on the screen have in their colour, from the left. */
const drawnPages = (page: Page) =>
    page.locator('.rf-sheets__page').evaluateAll((frames) =>
        frames
            .sort(
                (one, two) =>
                    one.getBoundingClientRect().left -
                    two.getBoundingClientRect().left
            )
            .map((frame) => {
                const picture = frame.querySelector('img');
                if (!picture) return null;
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 1;
                const context = canvas.getContext('2d')!;
                context.drawImage(picture, 0, 0);
                return context.getImageData(0, 0, 1, 1).data[0] / 10;
            })
    );

for (const file of ['comic.cbz', 'comic.cbr', 'comic.cb7', 'comic.cbt'])
    test(`${file} shows its pages in their order, two at once where they fit`, async ({
        page,
        serve
    }) => {
        const places = await serveBook(page, serve, { file });
        await read(page);
        // The cover is alone.
        await expect.poll(() => drawnPages(page)).toEqual([1]);
        await expect(place(page)).toHaveText('1 / 12');
        for (const pages of [
            [2, 3],
            [4, 5],
            // Drawn over two pages.
            [6],
            [7, 8],
            // The one that is damaged does not stop the others.
            [null, 10],
            [11, 12]
        ]) {
            await command(page, 'Next').click();
            await expect.poll(() => drawnPages(page)).toEqual(pages);
        }
        await expect(place(page)).toHaveText('11–12 / 12');
        await command(page, 'Previous').click();
        await expect.poll(() => drawnPages(page)).toEqual([null, 10]);
        await expect(
            reader(page).getByText('This page cannot be shown.')
        ).toBeVisible();

        await command(page, 'Table of Contents').click();
        await reader(page).getByRole('button', { name: 'The Storm' }).click();
        await expect.poll(() => drawnPages(page)).toEqual([7, 8]);
        await expect(chapter(page)).toHaveText('The Storm');

        await command(page, 'Back').click();
        await expect(reader(page)).toHaveCount(0);
        expect(places.at(-1)).toBeCloseTo(6 / 11, 5);
    });

test('a comic is read part by part, and one with a wrong name as a whole', async ({
    page,
    serve
}) => {
    const asked: string[] = [];
    // By the address of the server, or by that of the fixture behind it.
    const isTheBook = ({ pathname }: URL) =>
        pathname.endsWith('/Download') || pathname.endsWith('.cbz');
    page.on('response', (response) => {
        if (isTheBook(new URL(response.url())))
            asked.push(
                `${response.status()} ${response.request().headers().range ? 'part' : 'whole'}`
            );
    });
    await serveBook(page, serve, { file: 'comic.cbz' });
    await read(page);
    expect(asked).toContain('206 part');
    expect(asked).not.toContain('200 whole');
    await command(page, 'Back').click();

    await serveBook(page, serve, { file: 'named.cbz' });
    await read(page);
    await expect.poll(() => drawnPages(page)).toEqual([1]);
    expect(asked).toContain('200 whole');
});

test('a manga is read from right to left, and a comic that does not say so can be', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'manga.cbz' });
    await read(page);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => drawnPages(page)).toEqual([3, 2]);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => drawnPages(page)).toEqual([1]);
    await command(page, 'Back').click();

    await serveBook(page, serve, { file: 'comic.cbz' });
    await read(page);
    const direction = command(page, 'Read from right to left');
    await expect(direction).toHaveAttribute('aria-pressed', 'false');
    await direction.click();
    await expect(direction).toHaveAttribute('aria-pressed', 'true');
    await command(page, 'Next').click();
    // The side one turns to, not the order: that is the page before the first.
    await expect.poll(() => drawnPages(page)).toEqual([1]);
    await command(page, 'Previous').click();
    await expect.poll(() => drawnPages(page)).toEqual([3, 2]);
    await command(page, 'Back').click();

    // Kept for the next time.
    await open(page);
    await expect(direction).toHaveAttribute('aria-pressed', 'true');
});

test('a page grows where one looks, and is moved over before it turns', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'comic.cbz', leftAt: 5 / 11 });
    await read(page);
    await expect.poll(() => drawnPages(page)).toEqual([6]);
    const sheet = page.locator('.rf-sheets__page');
    const before = (await sheet.boundingBox())!;
    await expect(command(page, 'Smaller')).toHaveAttribute(
        'aria-disabled',
        'true'
    );
    for (let step = 0; step < 3; step++) await command(page, 'Larger').click();
    const after = (await sheet.boundingBox())!;
    expect(after.width / before.width).toBeCloseTo(2, 1);
    // What was in the middle still is.
    expect(after.x + after.width / 2).toBeCloseTo(
        before.x + before.width / 2,
        -1
    );

    await page.locator('.rf-book__page').focus();
    const left = () =>
        page.locator('.rf-sheets').evaluate((view) => view.scrollLeft);
    const start = await left();
    await page.keyboard.press('ArrowRight');
    await expect.poll(left).toBeGreaterThan(start);
    await expect.poll(() => drawnPages(page)).toEqual([6]);
    await expect(async () => {
        await page.keyboard.press('ArrowRight');
        expect(await shownPages(page)).toEqual([
            'Page 7 of 12',
            'Page 8 of 12'
        ]);
    }).toPass();
});

test('a long picture takes a good width, and is read downwards', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'strip.cbz' });
    await read(page);
    expect((await page.locator('.rf-sheets__page').boundingBox())!.width).toBe(
        800
    );
    const top = () =>
        page.locator('.rf-sheets').evaluate((view) => view.scrollTop);
    await page.keyboard.press('Space');
    await expect.poll(top).toBeGreaterThan(200);
    await expect(async () => {
        await page.keyboard.press('Space');
        expect(await shownPages(page)).toEqual(['Page 2 of 3']);
    }).toPass();
    await expect.poll(top).toBe(0);
});

test('a PDF has its words, its links, its contents and every picture', async ({
    page,
    serve
}) => {
    const places = await serveBook(page, serve, { file: 'tables.pdf' });
    const letters = page.waitForResponse(/\/libraries\/pdfjs\/cmaps\//);
    const decoder = page.waitForResponse(/\/libraries\/pdfjs\/wasm\/openjpeg/);
    await read(page);
    await expect.poll(() => shownPages(page)).toEqual(['Page 1 of 12']);
    await expect(page.getByText('Tide tables, page 1')).toBeAttached();
    await expect(
        page.getByRole('link', { name: 'https://outside.example/tide' })
    ).toHaveAttribute('href', 'https://outside.example/tide');

    // A name that leads to a page.
    await command(page, 'Table of Contents').click();
    await reader(page).getByRole('button', { name: 'Low water' }).click();
    await expect
        .poll(() => shownPages(page))
        .toEqual(['Page 2 of 12', 'Page 3 of 12']);
    await command(page, 'Back to where you were').click();
    await expect.poll(() => shownPages(page)).toEqual(['Page 1 of 12']);

    // One that leads out of the book, and leaves it open.
    const outside = page.evaluate(
        () =>
            new Promise((resolve) => {
                window.open = (...asked) => {
                    resolve(asked);
                    return null;
                };
            })
    );
    await command(page, 'Table of Contents').click();
    await reader(page).getByRole('button', { name: 'The harbour' }).click();
    expect(await outside).toEqual([
        'https://outside.example/harbour',
        '_blank',
        'noopener,noreferrer'
    ]);
    await expect.poll(() => shownPages(page)).toEqual(['Page 1 of 12']);

    await page.getByRole('link', { name: 'Link on the page' }).click();
    await expect(page.getByText('Tide tables, page 7')).toBeAttached();
    await expect(chapter(page)).toHaveText('2. Flow');

    // The fourth page has a red picture, and the fifth letters from another place.
    await command(page, 'Previous').click();
    await expect.poll(() => shownPages(page)).toEqual(['Page 6 of 12']);
    await command(page, 'Previous').click();
    await expect(page.getByText('潮汐')).toBeAttached();
    expect((await letters).status()).toBe(200);
    expect((await decoder).status()).toBe(200);
    await expect
        .poll(() =>
            page
                .getByRole('group', { name: 'Page 4 of 12' })
                .locator('canvas')
                .evaluate((canvas: HTMLCanvasElement) => [
                    ...canvas
                        .getContext('2d')!
                        .getImageData(
                            canvas.width / 2,
                            canvas.height * 0.55,
                            1,
                            1
                        )
                        .data.slice(0, 3)
                ])
        )
        .toEqual([200, 30, 60]);

    await line(page).focus();
    await page.keyboard.press('End');
    await expect.poll(() => shownPages(page)).toContain('Page 12 of 12');
    await command(page, 'Back').click();
    expect(places.at(-1)).toBe(1);
});

test('a PDF opens where it was left, and stays there', async ({
    page,
    serve
}) => {
    const places = await serveBook(page, serve, {
        file: 'tables.pdf',
        leftAt: 5 / 11
    });
    await read(page);
    await expect.poll(() => shownPages(page)).toEqual(['Page 6 of 12']);
    await command(page, 'Back').click();
    await expect(reader(page)).toHaveCount(0);
    expect(places.at(-1)).toBeCloseTo(5 / 11, 5);
});

for (const [what, file, message] of [
    ['with a password', 'locked.pdf', 'This book opens only with a password.'],
    [
        'without a page',
        'empty.pdf',
        'This book is in a format that cannot be read here.'
    ]
])
    test(`a PDF ${what} says so`, async ({ page, serve }) => {
        await serveBook(page, serve, { file });
        await open(page);
        await expect(page.getByText(message)).toBeVisible();
        await expect(reader(page)).toHaveCount(0);
    });

test('the pages can have the whole screen, and the controls come back', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'comic.cbz' });
    await read(page);
    await expectAccessible(page, { within: '.rf-book' });
    const box = async () =>
        (await page.locator('.rf-sheets__page').first().boundingBox())!;
    const { x, y, width, height } = await box();
    await page.mouse.click(x + width / 2, y + height / 2);
    await expect(line(page)).toBeHidden();
    await expect
        .poll(async () => (await box()).height)
        .toBe(page.viewportSize()!.height);
    await page.keyboard.press('ArrowUp');
    await expect(line(page)).toBeVisible();
});
