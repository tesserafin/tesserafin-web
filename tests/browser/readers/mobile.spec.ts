/** A book on a phone: one column, turned with a finger. */
import { expect, test } from '../support/test';
import {
    command,
    read,
    reader,
    serveBook,
    shownPages,
    visibleText
} from './support/book';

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

test('fingers turn the pages of a comic, and make them larger', async ({
    page,
    serve
}) => {
    await serveBook(page, serve, { file: 'comic.cbz' });
    await read(page);
    await expect.poll(() => shownPages(page)).toEqual(['Page 1 of 12']);
    const view = page.locator('.rf-sheets');
    const box = (await view.boundingBox())!;
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    /** Puts fingers down, moves them in steps, and lifts them. */
    const touch = (from: number[][], to: number[][]) =>
        view.evaluate(
            (element, [starts, ends]) => {
                const send = (type: string, at: number) => {
                    const touches = starts.map(
                        ([x, y], identifier) =>
                            new Touch({
                                identifier,
                                target: element,
                                clientX: x + (ends[identifier][0] - x) * at,
                                clientY: y + (ends[identifier][1] - y) * at
                            })
                    );
                    element.dispatchEvent(
                        new TouchEvent(type, {
                            bubbles: true,
                            cancelable: true,
                            touches: type === 'touchend' ? [] : touches,
                            changedTouches: touches
                        })
                    );
                };
                send('touchstart', 0);
                for (const at of [0.25, 0.5, 0.75, 1]) send('touchmove', at);
                send('touchend', 1);
            },
            [from, to] as const
        );

    // Upright, a phone has room for one page.
    await touch([[middle.x + 90, middle.y]], [[middle.x - 90, middle.y + 10]]);
    await expect.poll(() => shownPages(page)).toEqual(['Page 2 of 12']);
    await touch([[middle.x - 90, middle.y]], [[middle.x + 90, middle.y + 10]]);
    await expect.poll(() => shownPages(page)).toEqual(['Page 1 of 12']);

    const sheet = page.locator('.rf-sheets__page');
    const before = (await sheet.boundingBox())!;
    await touch(
        [
            [middle.x - 40, middle.y],
            [middle.x + 40, middle.y]
        ],
        [
            [middle.x - 120, middle.y],
            [middle.x + 120, middle.y]
        ]
    );
    const after = (await sheet.boundingBox())!;
    expect(after.width / before.width).toBeCloseTo(3, 1);
    // A finger moves over the page now, and turns nothing.
    await touch([[middle.x + 90, middle.y]], [[middle.x - 90, middle.y + 10]]);
    await page.waitForTimeout(300);
    expect(await shownPages(page)).toEqual(['Page 1 of 12']);

    // Two taps, and the whole page is back.
    await page.touchscreen.tap(middle.x, middle.y);
    await page.touchscreen.tap(middle.x, middle.y);
    await expect
        .poll(async () => (await sheet.boundingBox())!.width)
        .toBeLessThan(before.width * 1.3);

    // On its side, there is room for two.
    await page.setViewportSize({ width: 915, height: 412 });
    await command(page, 'Next').click();
    await expect
        .poll(() => shownPages(page))
        .toEqual(['Page 2 of 12', 'Page 3 of 12']);
    for (const control of await reader(page).getByRole('button').all()) {
        const place = (await control.boundingBox())!;
        expect(place.x + place.width).toBeLessThanOrEqual(915);
    }
});
