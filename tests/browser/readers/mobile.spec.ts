/** A book on a phone: one column, turned with a finger. */
import { expect, test } from '../support/test';
import { read, reader, serveBook, visibleText } from './support/book';

test('a tap at the side turns the page, and everything fits', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'novel.epub' });
    await read(page);
    const first = await visibleText(page);
    const { width, height } = page.viewportSize()!;
    await page.touchscreen.tap(width * 0.9, height / 2);
    await expect.poll(() => visibleText(page)).not.toBe(first);
    await page.touchscreen.tap(width * 0.1, height / 2);
    await expect.poll(() => visibleText(page)).toBe(first);

    for (const control of await reader(page).getByRole('button').all()) {
        const box = (await control.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
});
