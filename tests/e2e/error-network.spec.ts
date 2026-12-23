import { expect, test } from './support/origin-inventory';
import { type Page, type Route } from '@playwright/test';
import { activeSpinner, navHome, PASSWORD, signIn } from './support/b2';

/**
 * The server cannot be reached while the app is loaded: a visible state within
 * {@link RECOVERY_BUDGET_MS}, and a way back once it answers again.
 *
 * The requests are refused in the browser, with the error it raises for a server that does not listen:
 * the server itself is shared with the other specs. The files of the app still load, so that the failure
 * under test is not a page that never loaded.
 */

/** How long the product gets to reach a visible failure state before this spec calls it stuck. */
const RECOVERY_BUDGET_MS = 45_000;

/** Requests the SPA needs in order to BE loaded. Everything else is API traffic. */
const STATIC_ASSET =
    /\.(js|mjs|css|html|png|jpe?g|svg|ico|woff2?|ttf|map|json)(\?|$)/i;

/** Whatever says that the server cannot be reached: a page of its own, or a state in the shell. */
const failureSurface = (page: Page) =>
    page
        .locator('#connectionErrorPage')
        .or(page.locator('[data-rf-slot="state-error"]'))
        .or(page.locator('.toastContainer .toast'))
        .first();

/**
 * Cuts every API request.
 *
 * The document itself and the SPA's static assets pass. Aborting the document instead
 * fails the navigation with `net::ERR_CONNECTION_REFUSED` before any product code runs —
 * that is the browser's error page, not Tesserafin's, and asserting on it would prove
 * nothing about how the product handles an unreachable server. What this models is the
 * real shape of the failure: the application is loaded and running, and every call it
 * makes to its server is refused.
 */
const cutTheServer = (route: Route) => {
    const request = route.request();
    if (
        request.resourceType() === 'document' ||
        STATIC_ASSET.test(new URL(request.url()).pathname)
    ) {
        return route.continue();
    }
    return route.abort('connectionrefused');
};

test.describe('unreachable server', () => {
    test('an unreachable server reaches a bounded visible state, and never an endless spinner', async ({
        page
    }, testInfo) => {
        await signIn(page);

        await page.route('**/*', cutTheServer);
        await page.reload({ waitUntil: 'domcontentloaded' });

        // The product must SAY something. Which surface says it is the product's choice —
        // the standalone connection-error page, or an error state inside the shell — so the
        // assertion is on reaching a visible failure, not on one particular component.
        await expect(
            failureSurface(page),
            'an unreachable server must produce a visible state within the budget, not an endless wait'
        ).toBeVisible({ timeout: RECOVERY_BUDGET_MS });

        // Not stuck behind it.
        await expect(
            activeSpinner(page),
            'the loading indicator must not still be active once the failure is on screen'
        ).toHaveCount(0);

        // Not blank: something is genuinely rendered.
        const bodyText = (
            (await page.locator('body').innerText()) || ''
        ).trim();
        expect(
            bodyText.length,
            'the failure state must not be a blank page'
        ).toBeGreaterThan(0);

        testInfo.annotations.push({
            type: 'network-failure-surface',
            description: bodyText.slice(0, 400)
        });

        // Nothing sensitive on screen. The password is the obvious one; `/config`, `/cache`
        // and `/media` are the container's internal mount points, and an error that quotes a
        // server path tells a user things they have no business seeing.
        expect(
            bodyText,
            'the error must not contain the password'
        ).not.toContain(PASSWORD);
        for (const internalPath of ['/config/', '/cache/', '/media/']) {
            expect(
                bodyText,
                `the error must not expose the server-internal path ${internalPath}`
            ).not.toContain(internalPath);
        }
        expect(
            /api[_-]?key|accesstoken|token="/i.test(bodyText),
            'the error must not display an API key or access token'
        ).toBe(false);
    });

    test('the same server becoming reachable again recovers the session, with nothing cleared', async ({
        page
    }) => {
        await signIn(page);

        await page.route('**/*', cutTheServer);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(
            failureSurface(page),
            'the failure state must be reached before recovery can be claimed'
        ).toBeVisible({ timeout: RECOVERY_BUDGET_MS });

        // The server comes back. Browser storage is untouched — no context reset, no
        // localStorage clearing — which is the whole point: a user does not clear site data
        // to recover from their server having been down.
        await page.unroute('**/*');
        await page.goto('/#/home');

        await expect(
            navHome(page),
            'recovery must reach the real home shell again without clearing browser data'
        ).toBeVisible({ timeout: RECOVERY_BUDGET_MS });
        await expect(
            page.getByRole('link', { name: /^Movies$/ }).first(),
            'the library must be browsable again after recovery'
        ).toBeAttached({ timeout: RECOVERY_BUDGET_MS });
    });

    test('a server that is still starting does not end the session', async ({
        page
    }) => {
        await signIn(page);

        // It already says who it is, and cannot say yet whose session this is.
        await page.route('**/System/Info', (route) =>
            route.fulfill({ status: 503 })
        );
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(failureSurface(page)).toBeVisible({
            timeout: RECOVERY_BUDGET_MS
        });

        await page.unroute('**/System/Info');
        await page.getByRole('button', { name: /retry|réessayer/i }).click();

        await expect(
            navHome(page),
            'the session must still be there once the server has started'
        ).toBeVisible({ timeout: RECOVERY_BUDGET_MS });
    });
});
