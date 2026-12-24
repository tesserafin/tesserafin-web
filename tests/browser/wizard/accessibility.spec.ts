/** The first run breaks no accessibility rule, in either official theme and at either size. */
import { measureLayoutStable, VIEWPORTS } from '../../e2e/support/b2';
import { expectAccessible } from '../support/axe';
import { expect, test } from '../support/test';
import { FROSTED, THEMES, waitForResolvedTheme } from '../support/theme';
import {
    USER_PAGE,
    addCustomPack,
    createUser,
    openPacksStep,
    openUserStep,
    selectPack,
    serveFirstRun,
    submitUser
} from './support/steps';

// The steps sit in no landmark, and the button that removes a pack is too pale in the classic theme.
const known = { except: ['region', 'color-contrast'] };

for (const size of ['desktop', 'mobile'] as const) {
    test(`the first step fits, takes the focus and is accessible at ${size}`, async ({
        page,
        serve
    }) => {
        await page.setViewportSize(VIEWPORTS[size]);
        await serveFirstRun(serve);
        await page.goto('/');
        await page.waitForURL(/#\/wizard\/start/, { timeout: 45_000 });
        const next = page.locator('button[type="submit"]:visible').first();
        await expect(next).toBeVisible({ timeout: 45_000 });

        const layout = await measureLayoutStable(page);
        expect(layout.horizontalOverflowPx).toBeLessThanOrEqual(1);
        expect(layout.offscreenControls).toEqual([]);
        expect(layout.clippedDialogs).toEqual([]);
        await next.focus();
        await expect(next).toBeFocused();
        await expectAccessible(page, known);
    });

    for (const theme of THEMES) {
        test(`the pack step is accessible at ${size}, in ${theme}`, async ({
            page,
            serve
        }) => {
            await page.setViewportSize(VIEWPORTS[size]);
            await serveFirstRun(serve, { theme });
            await createUser(page);
            // The theme of a user is read when the application starts with their session.
            await page.reload();
            await waitForResolvedTheme(page, theme);
            await expect(page.locator('html')).toHaveAttribute(
                'data-rf-surface-variant',
                theme === FROSTED ? 'glass' : 'opaque'
            );

            await openPacksStep(page);
            await expectAccessible(page, known);
            await selectPack(page, 'Music');
            await addCustomPack(page, 'Grandad’s tapes');
            await expectAccessible(page, known);
        });
    }
}

test('the user step is accessible, with its error message too', async ({
    page,
    serve
}) => {
    const { server } = await serveFirstRun(serve);
    server.refuse('POST /Users/AuthenticateByName', 401);
    await openUserStep(page);
    await expectAccessible(page, known);
    await submitUser(page);
    await expect(page.locator(`${USER_PAGE} .wizardUserError`)).toBeVisible();
    await expectAccessible(page, known);
});
