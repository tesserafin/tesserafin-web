/**
 * A book is content from somebody else, shown on the origin of the application. `fixtures/hostile.epub`
 * tries what a page can do to the one around it.
 */
import type { Request } from '@playwright/test';

import { expect, test as base } from '../support/test';
import { command, read, serveBook, sheets, visibleText } from './support/book';

/** This test counts itself: the browser also tells of the requests it refuses. */
const test = base.extend({
    foreignAddresses: async ({ page: _ }, use) => use()
});

test('a book cannot run a script, nor ask for anything outside', async ({
    page,
    serve
}) => {
    const asked: Request[] = [];
    page.on('request', (request) => {
        if (request.url().includes('outside.example')) asked.push(request);
    });
    await serveBook(page, serve, { file: 'hostile.epub' });
    await read(page);
    await expect
        .poll(() => visibleText(page))
        .toContain('The first page of a book with intentions.');
    await sheets(page)[0].getByText('A link').click();
    // Longer than the page waits to go elsewhere.
    await page.waitForTimeout(1500);
    await expect
        .poll(() => visibleText(page))
        .toContain('The first page of a book with intentions.');

    await command(page, 'Next').click();
    await expect.poll(() => visibleText(page)).toContain('Second page');
    await page.waitForTimeout(300);

    expect(
        await page.evaluate(() => (window as { acted?: string[] }).acted)
    ).toBeUndefined();
    expect(asked.map((request) => request.failure()?.errorText)).toEqual(
        asked.map(() => 'csp')
    );
});
