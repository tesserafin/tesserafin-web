/** The player lies over everything, and does not stay when there is nothing to play. */
import { expect, test } from '../support/test';
import { openHome, serveShell } from '../shell/support/navigation';

test('the page has the whole window, and leaves it when nothing plays', async ({
    page,
    serve
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await serveShell(serve);
    await openHome(page);

    await page.evaluate(() => {
        window.location.hash = '#/video';
    });
    const player = page.locator('#videoOsdPage');
    await expect(player).toBeAttached();
    expect(await player.boundingBox()).toEqual({
        x: 0,
        y: 0,
        width: 1280,
        height: 720
    });

    await expect(page).toHaveURL(/#\/home/);
    await expect(player).not.toBeAttached();
});
