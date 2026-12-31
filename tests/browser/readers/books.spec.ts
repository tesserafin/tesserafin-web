/**
 * The reader of books in the production build, with a book of each format it knows. Where they come
 * from: `fixtures/make-books.mjs`.
 */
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
    sheets,
    visibleText
} from './support/book';

for (const file of [
    'novel.epub',
    'novel.azw3',
    'novel.mobi',
    'novel.fb2',
    'novel.fbz'
])
    test(`${file} opens at its first page, turns, and goes to a chapter`, async ({
        page,
        serve
    }) => {
        const places = await serveBook(page, serve, { file });
        await read(page);
        await expect
            .poll(() => visibleText(page))
            .toContain('Here begins chapter 1 of the novel.');

        const first = await visibleText(page);
        await command(page, 'Next').click();
        await expect.poll(() => visibleText(page)).not.toBe(first);
        await command(page, 'Previous').click();
        await expect.poll(() => visibleText(page)).toBe(first);

        await command(page, 'Table of Contents').click();
        await reader(page)
            .getByRole('dialog', { name: 'Table of Contents' })
            .getByRole('button', { name: '3. The Second Key' })
            .click();
        await expect
            .poll(() => visibleText(page))
            .toContain('Here begins chapter 3 of the novel.');
        await expect(chapter(page)).toHaveText('3. The Second Key');

        await command(page, 'Back').click();
        await expect(reader(page)).toHaveCount(0);
        // About half of the book is behind.
        expect(places.at(-1)).toBeGreaterThan(0.4);
        expect(places.at(-1)).toBeLessThan(0.6);
    });

test('a book opens where it was left, and does not slip when it is closed', async ({
    page,
    serve
}) => {
    const places = await serveBook(page, serve, {
        file: 'novel.epub',
        leftAt: 0.55
    });
    await expect(
        page.getByRole('button', { name: 'Continue reading' })
    ).toBeVisible();
    await read(page);
    await expect(chapter(page)).toHaveText('3. The Second Key');
    const text = await visibleText(page);
    await page.keyboard.press('Escape');
    await expect(reader(page)).toHaveCount(0);

    // Opened again where it was closed, it shows the same page: it does not slip back a little each time.
    await page.unrouteAll();
    const again = await serveBook(page, serve, {
        file: 'novel.epub',
        leftAt: places.at(-1)
    });
    await read(page);
    expect(await visibleText(page)).toBe(text);
    await page.keyboard.press('Escape');
    await expect.poll(() => again.at(-1)).toBeCloseTo(places.at(-1)!, 5);
});

test('the keys turn the pages, and the last page is the end', async ({
    page,
    serve
}) => {
    const places = await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const first = await visibleText(page);
    for (const [forward, back] of [
        ['ArrowRight', 'ArrowLeft'],
        ['PageDown', 'PageUp'],
        ['Space', 'Shift+Space']
    ]) {
        await page.keyboard.press(forward);
        await expect.poll(() => visibleText(page)).not.toBe(first);
        await page.keyboard.press(back);
        await expect.poll(() => visibleText(page)).toBe(first);
    }

    // Pressed faster than a page turns, the second is not lost.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => visibleText(page)).toBe(first);

    await page.keyboard.press('End');
    await expect(line(page)).toHaveValue('1');
    await expect(chapter(page)).toHaveText('4. A Slow Bell');
    await expect.poll(() => places.at(-1)).toBe(1);
    await page.keyboard.press('Home');
    await expect(line(page)).toHaveValue('0');
});

test('a chapter that is missing is passed over, in both directions', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'gaps.epub' });
    await read(page);
    // The first one is missing too.
    await expect
        .poll(() => visibleText(page))
        .toContain('Here begins chapter 2 of the novel.');

    // A key is for the page that is shown: none is pressed before the last one has been seen to act.
    const turnTo = async (key: string, sentence: string) => {
        await expect(async () => {
            const before = await visibleText(page);
            if (before.includes(sentence)) return;
            await page.keyboard.press(key);
            await expect
                .poll(() => visibleText(page), { timeout: 2000 })
                .not.toBe(before);
            expect(await visibleText(page)).toContain(sentence);
        }).toPass();
    };
    await turnTo('PageDown', 'Here begins chapter 4 of the novel.');
    await expect(chapter(page)).toHaveText('4. A Slow Bell');
    await turnTo('PageUp', 'Here begins chapter 2 of the novel.');
    await expect(chapter(page)).toHaveText('2. New Charts');
});

test('a message above the reader has its own keys', async ({ page, serve }) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const first = await visibleText(page);
    await page.evaluate(() => {
        const message = document.createElement('button');
        message.textContent = 'Not yet';
        message.onclick = () => {
            message.textContent = 'Heard';
        };
        document.body.append(message);
        message.focus();
    });
    await page.keyboard.press('Space');
    await expect(page.getByText('Heard')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    expect(await visibleText(page)).toBe(first);
});

test('a click at the side of a page turns it, and one in the middle does not', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const first = await visibleText(page);
    const box = (await page.locator('.rf-book__page').boundingBox())!;
    const click = (part: number) =>
        page.mouse.click(box.x + box.width * part, box.y + box.height / 2);

    await click(0.9);
    await expect.poll(() => visibleText(page)).not.toBe(first);
    const second = await visibleText(page);
    // In the page itself, whose document is as wide as the chapter.
    await click(0.2);
    await expect.poll(() => visibleText(page)).toBe(first);
    await click(0.8);
    await expect.poll(() => visibleText(page)).toBe(second);
    await click(0.5);
    await page.waitForTimeout(300);
    expect(await visibleText(page)).toBe(second);
});

test('a note opens from its number, and there is a way back', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const first = await visibleText(page);
    await sheets(page)[0].getByText('[1]').click();
    await expect
        .poll(() => visibleText(page))
        .toContain('The breakwater was never on any chart.');
    await command(page, 'Back to where you were').click();
    await expect.poll(() => visibleText(page)).toBe(first);
    await expect(command(page, 'Back to where you were')).toHaveCount(0);
});

test('the paper and the size of the text are those chosen last', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const look = () =>
        sheets(page)[0].evaluate(() => {
            const text = document.querySelector('p.black')!;
            const { color, fontSize } = getComputedStyle(text);
            const { backgroundColor } = getComputedStyle(document.body);
            // Firefox counts in sixty-fourths of a pixel.
            const size = Math.round(Number.parseFloat(fontSize) * 10) / 10;
            return { color, size, backgroundColor };
        });
    // The book wrote this paragraph in black.
    expect(await look()).toEqual({
        color: 'rgb(216, 218, 220)',
        size: 16,
        backgroundColor: 'rgb(18, 18, 18)'
    });

    await command(page, 'Paper color').click();
    await command(page, 'Paper color').click();
    await command(page, 'Text size: Larger').click();
    await command(page, 'Text size: Larger').click();
    const chosen = {
        color: 'rgb(70, 53, 31)',
        size: 20.8,
        backgroundColor: 'rgb(244, 236, 216)'
    };
    await expect.poll(look).toEqual(chosen);

    await command(page, 'Back').click();
    await expect(reader(page)).toHaveCount(0);
    await read(page);
    await expect.poll(look).toEqual(chosen);
});

test('a book of drawn pages shows two at once, and ends', async ({
    page,
    serve
}) => {
    const places = await serveBook(page, serve, { file: 'picture.epub' });
    await read(page);
    await expect.poll(() => visibleText(page)).toContain('Drawing 1');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => visibleText(page)).toMatch(/Drawing 2\s+Drawing 3/);
    // Its text has the size it was drawn with.
    await expect(command(page, 'Text size: Larger')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => visibleText(page)).toContain('Drawing 6');
    await expect.poll(() => places.at(-1)).toBe(1);
});

for (const [what, shelf, message] of [
    [
        'a book locked by its shop',
        { file: 'locked.epub' },
        'This book is locked by the shop it was bought from.'
    ],
    [
        'a file that is no book',
        { file: 'zip.mjs', path: '/books/novel.epub' },
        'This book is in a format that cannot be read here.'
    ],
    [
        'a format no reader opens',
        { file: 'novel.epub', path: '/books/novel.lit' },
        'the media is not supported by this client'
    ]
] as const)
    test(`${what} says so, and keeps its place`, async ({ page, serve }) => {
        const places = await serveBook(page, serve, { ...shelf, leftAt: 0.4 });
        await open(page);
        await expect(page.getByText(message)).toBeVisible();
        await expect(reader(page)).toHaveCount(0);
        expect(places).toEqual([]);
    });

test('the reader keeps the rules of accessibility', async ({ page, serve }) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    await expectAccessible(page, { within: '.rf-book' });
    await command(page, 'Table of Contents').click();
    await expect(
        page.getByRole('button', { name: '1. The Missing Step' })
    ).toBeFocused();
    await expectAccessible(page, { within: '.rf-book [role="dialog"]' });
});
