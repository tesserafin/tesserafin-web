/** A book read with a remote: four arrows, a key to choose, and one to go back. */
import { expect, test } from '../support/test';
import {
    chapter,
    command,
    line,
    read,
    reader,
    serveBook,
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
