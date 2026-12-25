/** The controls of the player lie over the film, which has the whole window. */
import { expect, test } from '../support/test';
import { openHome, serveShell } from '../shell/support/navigation';

test('the title is at the top, and the page takes every click', async ({
    page,
    serve
}) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await serveShell(serve);
    await openHome(page);
    // As it is shown: with nothing to play, the player closes at once.
    const boxes = await page.evaluate(
        () =>
            new Promise((resolve) => {
                document.addEventListener('viewshow', () => {
                    const boxOf = (selector: string) => {
                        const { x, y, width, height } = document
                            .querySelector(selector)!
                            .getBoundingClientRect();
                        return { x, y, width, height };
                    };
                    resolve({
                        title: boxOf('.videoOsdTop'),
                        page: boxOf('#videoOsdPage')
                    });
                });
                window.location.hash = '#/video';
            })
    );
    expect(boxes).toMatchObject({
        title: { x: 0, y: 0, width: 1280 },
        page: { x: 0, y: 0, width: 1280, height: 720 }
    });
});
