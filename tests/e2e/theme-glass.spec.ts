import type { Page } from '@playwright/test';
import { signIn } from './support/b2';
import { capturePath } from './support/captures';
import { expect, test } from './support/origin-inventory';
import { adminUserId, moviesLibraryId } from './support/server';

/**
 * Glass reaches the page: its tokens load with the theme, and Home and the library are painted with them.
 * `--rf-blur-md` tells the themes apart, `0` in Classic and `16px` in Glass, whatever the page shows.
 *
 * The theme is set as a returning user has it, in the user's own `appTheme` key.
 */

test.describe('theme: Tesserafin Glass', () => {
    let userId = '';
    let libraryId = '';

    test.beforeAll(async () => {
        userId = await adminUserId();
        libraryId = await moviesLibraryId();
    });

    /**
     * The app has finished booting into an authenticated session and is rendering real content.
     *
     * Home tabs only exist behind a live session, so this is false on the login screen and false
     * mid-boot — which is exactly the distinction every helper below needs, and exactly the one a
     * network-idle wait cannot make.
     */
    const expectSignedIn = async (page: Page) => {
        await expect(page.getByRole('tab').first()).toBeVisible({
            timeout: 20_000
        });
    };

    const applyTheme = async (page: Page, themeId: string) => {
        await page.evaluate(
            ([key, value]) => window.localStorage.setItem(key, value),
            [`${userId}-appTheme`, themeId]
        );
        await page.reload();

        // Two conditions, and the first is not redundant.
        //
        // `data-rf-theme` alone is NOT a sufficient readiness signal, because for the DEFAULT
        // theme it is already correct while the app is still on the login screen: the theme
        // runtime mounts and writes `official.classic` before any session is restored. A helper
        // that waited only on the attribute would therefore return a half-booted page for Classic
        // (and only for Classic), and the navigation that follows would interrupt the session
        // restore — landing the next assertion on the sign-in form. That is precisely the failure
        // `networkidle` used to mask, and why removing it exposed a defect only in the Classic
        // test while the Glass test kept passing.
        //
        // So: wait for the session to be genuinely back, THEN for the requested theme to be the
        // one applied.
        await expectSignedIn(page);
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            themeId,
            { timeout: 20_000 }
        );
    };

    // The frosted identity is delivered by the `--rf-blur-md` token, which resolves to `0` under
    // Classic (statically bundled) and `16px` under Glass — but only once Glass's lazy token chunk
    // has injected its `[data-rf-theme="official.glass"]` rules. Asserting the resolved custom
    // property on `<html>` proves the frosted chunk actually reached the page, independently of
    // whether any given media shelf has rendered a `.rf-media-card` yet (which varies with library
    // state and lazy shelves) — the card CSS that consumes this token is unit-covered separately.
    // `data-rf-theme` flips before the chunk lands, so poll rather than read once.
    const readBlurToken = (page: Page): Promise<string> =>
        page.evaluate(() =>
            getComputedStyle(document.documentElement)
                .getPropertyValue('--rf-blur-md')
                .trim()
        );

    const expectBlurToken = async (page: Page, pattern: RegExp) => {
        await expect
            .poll(() => readBlurToken(page), { timeout: 20_000 })
            .toMatch(pattern);
    };

    // These routes are reached with a plain `goto`, and deliberately without the `reload()` that
    // used to follow it.
    //
    // The reload was there because a goto that only changes the HASH is treated as
    // already-complete and can leave the SPA mid-transition. That reasoning does not apply to
    // these two calls: the app is served from `/web/`, so navigating to `/#/...` changes the path
    // as well as the hash and is a real document navigation that boots the app on the target
    // route. The extra reload therefore forced a SECOND boot that interrupted the first one — and
    // interrupting a boot is what strands the app on the sign-in form, since the session restore
    // never completes.
    //
    // The route-specific element each helper waits for is the readiness condition on its own: it
    // is something the route renders and the other route does not, so it proves both that the page
    // is up and that the /home and /library captures cannot alias. No network-state wait sits in
    // front of it, since `networkidle` would only add a weaker gate that can time out while the
    // product is perfectly ready (see `signIn`).
    const gotoHome = async (page: Page) => {
        await page.goto('/#/home');
        await expectSignedIn(page);
    };

    const gotoLibrary = async (page: Page) => {
        await page.goto(`/#/library/${libraryId}`);
        // The library's own items, in whichever layout the active theme composes. Both official
        // recipes are grids today, but a recipe may ask for `"layout": "shelf"`, and waiting for
        // `media-grid` would then wait for something that is never rendered.
        await expect(
            page
                .locator('[data-rf-library-layout] [data-rf-slot="media-card"]')
                .first()
        ).toBeVisible({ timeout: 20_000 });
    };

    test('Classic (default) renders flat surfaces on /home and /library', async ({
        page
    }) => {
        await signIn(page);
        await applyTheme(page, 'official.classic');

        await gotoHome(page);
        await expectBlurToken(page, /^0(px)?$/);
        await page.screenshot({
            path: capturePath('glass-captures', 'classic-home.png')
        });

        await gotoLibrary(page);
        await expectBlurToken(page, /^0(px)?$/);
        await page.screenshot({
            path: capturePath('glass-captures', 'classic-library.png')
        });
    });

    test('Glass frosts the same surfaces on /home and /library', async ({
        page
    }) => {
        await signIn(page);
        await applyTheme(page, 'official.glass');

        await gotoHome(page);
        await expectBlurToken(page, /^16px$/);
        await page.screenshot({
            path: capturePath('glass-captures', 'glass-home.png')
        });

        await gotoLibrary(page);
        await expectBlurToken(page, /^16px$/);
        await page.screenshot({
            path: capturePath('glass-captures', 'glass-library.png')
        });
    });
});
