/** A book read with a remote: four arrows, a key to choose, and one to go back. */
import { expect, test } from '../support/test';
import {
    chapter,
    command,
    line,
    read,
    reader,
    serveBook,
    shownPages,
    visibleText
} from './support/book';

test('a remote turns the pages, and reaches every control', async ({
    page,
    serve
}) => {
    await page.addInitScript(() => localStorage.setItem('layout', 'tv'));
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const press = (key: string) => page.keyboard.press(key);
    const first = await visibleText(page);

    await press('ArrowRight');
    await expect.poll(() => visibleText(page)).not.toBe(first);
    await press('ArrowLeft');
    await expect.poll(() => visibleText(page)).toBe(first);

    // The line, by hundredths.
    await press('ArrowDown');
    await expect(line(page)).toBeFocused();
    for (let step = 0; step < 30; step++) await press('ArrowRight');
    await expect(line(page)).toHaveValue('0.3');
    await expect(chapter(page)).toHaveText('2. New Charts');

    // The buttons under it, up to the chapters.
    await press('ArrowDown');
    await expect(command(page, 'Previous')).toBeFocused();
    await press('ArrowRight');
    await press('ArrowRight');
    await expect(command(page, 'Table of Contents')).toBeFocused();
    await press('Enter');
    const contents = reader(page).getByRole('dialog');
    await expect(
        contents.getByRole('button', { name: '2. New Charts' })
    ).toBeFocused();
    await press('ArrowDown');
    await press('ArrowDown');
    await expect(
        contents.getByRole('button', { name: '3. The Second Key' })
    ).toBeFocused();
    await press('Enter');
    await expect(chapter(page)).toHaveText('3. The Second Key');

    // The page has the arrows again.
    await expect(contents).toHaveCount(0);
    const third = await visibleText(page);
    await press('ArrowRight');
    await expect.poll(() => visibleText(page)).not.toBe(third);

    // Up is the bar with the way out.
    await press('ArrowUp');
    await expect(command(page, 'Back')).toBeFocused();
    await press('ArrowDown');
    await press('Escape');
    await expect(reader(page)).toHaveCount(0);
});

test('a remote reads a comic, and looks at a part of its page', async ({
    page,
    serve
}) => {
    await page.addInitScript(() => localStorage.setItem('layout', 'tv'));
    await serveBook(page, serve, { file: 'comic.cbz', leftAt: 5 / 11 });
    await read(page);
    const press = (key: string) => page.keyboard.press(key);
    await expect.poll(() => shownPages(page)).toEqual(['Page 6 of 12']);
    await press('ArrowLeft');
    await expect
        .poll(() => shownPages(page))
        .toEqual(['Page 4 of 12', 'Page 5 of 12']);
    await press('ArrowRight');
    await expect.poll(() => shownPages(page)).toEqual(['Page 6 of 12']);

    // The line, by pages.
    await press('ArrowDown');
    await expect(line(page)).toBeFocused();
    await press('ArrowRight');
    await expect
        .poll(() => shownPages(page))
        .toEqual(['Page 7 of 12', 'Page 8 of 12']);
    await press('ArrowLeft');
    await expect.poll(() => shownPages(page)).toEqual(['Page 6 of 12']);

    // Larger: the arrows move over the page first.
    await press('ArrowDown');
    for (let stop = 0; stop < 5; stop++) await press('ArrowRight');
    await expect(command(page, 'Larger')).toBeFocused();
    for (let step = 0; step < 4; step++) await press('Enter');
    await press('ArrowUp');
    await press('ArrowUp');
    const top = () =>
        page.locator('.rf-sheets').evaluate((view) => view.scrollTop);
    const start = await top();
    await press('ArrowDown');
    await expect.poll(top).toBeGreaterThan(start);
    await expect(line(page)).not.toBeFocused();
    // And leave it where it ends.
    await expect(async () => {
        await press('ArrowDown');
        await expect(line(page)).toBeFocused({ timeout: 100 });
    }).toPass();
});
