import { expect, test } from '../support/test';
import {
    chooseFrench,
    expectFrench,
    expectPlaying,
    playButton,
    Viewer,
    watchTheEnd
} from './support/journey';

/**
 * The films of a saga on a real server: "Chase Collection" of its ci/serve-e2e.sh. The second film holds
 * its languages in the other order.
 */

test.describe('the films of a saga on a real server', () => {
    test.setTimeout(120_000);
    let viewer: Viewer;

    test.beforeEach(async () => {
        viewer = await Viewer.create('Movie', 'Another Chase');
    });

    test.afterEach(() => viewer.remove());

    test('leads from one film to the next, in the chosen language', async ({
        browser
    }) => {
        const page = await viewer.open(browser);
        const saga = page.locator('[data-detail-section="sagaSection"]');
        await expect(
            saga.getByRole('heading', { name: 'Chase Collection' })
        ).toBeVisible({ timeout: 25_000 });
        await expect(saga.locator('.itemDetailsCard')).toHaveText([
            /The Chase/,
            /Another Chase.*This film/s,
            /Chase of the Toys/
        ]);
        await saga.getByRole('link', { name: 'Previous: The Chase' }).click();
        await expect(
            saga.getByRole('link', { name: 'Next: Another Chase' })
        ).toBeVisible();
        await expect(saga.getByText('Previous:')).toHaveCount(0);

        await playButton(page, /^Play$/).click();
        await expectPlaying(viewer, page, 'The Chase');
        await chooseFrench(page);
        await expectPlaying(viewer, page, 'The Chase');

        await page.mouse.move(400, 300);
        await page.getByRole('button', { name: 'Skip to next' }).click();
        await expectPlaying(viewer, page, 'Another Chase');
        await expectFrench(page);

        await page.mouse.move(400, 300);
        await page.getByRole('button', { name: 'Skip to previous' }).click();
        await expectPlaying(viewer, page, 'The Chase');
        await expectFrench(page);

        // The next film is offered, not started: the page comes back.
        await watchTheEnd(page);
        await expect(page.locator('video')).toHaveCount(0, { timeout: 30_000 });
        await expect(
            saga.getByRole('link', { name: 'Next: Another Chase' })
        ).toBeVisible();
        await page.context().close();

        // Another device, another film, the same language.
        const other = await viewer.open(browser);
        await playButton(other, /^Play$/).click();
        await expectPlaying(viewer, other, 'Another Chase');
        await expectFrench(other);
        await other.context().close();
    });
});
