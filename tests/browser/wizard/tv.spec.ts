/**
 * The pack step with a remote. `scripts/keyboardNavigation.js` drops the keys of a remote outside the
 * TV layout, so the layout is checked first.
 */
import { expect, test } from '../support/test';
import {
    CHOSEN,
    PACKS_PAGE,
    createUser,
    openPacksStep,
    serveFirstRun
} from './support/steps';

test('the packs can be chosen and submitted with a remote', async ({
    page,
    serve
}) => {
    const { server, names } = await serveFirstRun(serve, { layout: 'tv' });
    await createUser(page);
    await openPacksStep(page);
    await expect(page.locator('html')).toHaveClass(/layout-tv/);

    for (const control of [
        '#suggestedPack5Selected',
        '#suggestedPack7Selected',
        '#radioContentPackFirst'
    ]) {
        await page.locator(control).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator(control)).toBeChecked();
    }
    await page.locator(`${PACKS_PAGE} button[type="submit"]`).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });

    expect(names().sort()).toEqual(
        [...CHOSEN, 'Sport', 'Theatre and performances'].sort()
    );
    expect(
        server.asked('POST /Users/Configuration').at(-1)?.body
    ).toMatchObject({ ContentPackBrowsingPreference: 'ContentPackFirst' });
});
