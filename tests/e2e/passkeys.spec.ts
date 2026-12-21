import { expect, test } from '@playwright/test';

import {
    addVirtualAuthenticator,
    enablePasskeys,
    localhostBaseUrl,
    signInWithPassword
} from './support/passkeys';

/**
 * RFC-0012 — passkeys in a real Chromium against a real server (`ci/serve-e2e.sh`), with the browser's
 * virtual authenticator. Uses the plain Playwright `test`: the page is on `localhost`, not on the
 * `127.0.0.1` address the origin inventory is keyed to.
 */

test.describe.configure({ mode: 'serial' });

test.describe('passkeys (RFC-0012)', () => {
    test.beforeAll(async ({ request }) => {
        await enablePasskeys(request);
    });

    test.afterAll(async ({ request }) => {
        await enablePasskeys(request, false);
    });

    test('a person adds, renames and deletes a passkey from Settings → Passkeys', async ({
        page
    }) => {
        await addVirtualAuthenticator(page);
        await signInWithPassword(page);

        await page.locator('.rf-user-menu-button').click();
        await page.getByRole('menuitem', { name: 'Passkeys' }).click();
        await expect(
            page.getByRole('heading', { name: 'Passkeys' })
        ).toBeVisible({ timeout: 25_000 });
        await expect(page.getByText('You have no passkeys yet.')).toBeVisible();

        const registered = page.waitForResponse(
            (r) =>
                r.url().endsWith('/Users/Me/Passkeys') &&
                r.request().method() === 'POST'
        );
        await page.getByRole('button', { name: 'Add a passkey' }).click();
        expect((await registered).status()).toBe(200);
        await expect(page.getByRole('status')).toHaveText('Passkey added.');
        const item = page.locator('[data-rf-passkey]');
        await expect(item).toHaveCount(1);
        await expect(item).toContainText('Never used');

        await page.getByRole('button', { name: /^Rename passkey: / }).click();
        await page
            .getByRole('dialog')
            .getByLabel('Name')
            .fill('Playwright laptop');
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Save' })
            .click();
        await expect(item).toContainText('Playwright laptop');

        await page
            .getByRole('button', { name: 'Delete passkey: Playwright laptop' })
            .click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await expect(page.getByText('You have no passkeys yet.')).toBeVisible();
    });

    test('on an address that is not the passkey domain, the page explains instead of offering Add', async ({
        page
    }) => {
        const ip =
            process.env.TESSERAFIN_E2E_BASE_URL ?? 'http://127.0.0.1:8096';
        await page.goto(`${ip}/web/#/login`, { waitUntil: 'domcontentloaded' });
        const name = page.locator('#txtManualName');
        const manual = page.getByRole('button', { name: 'Manual Login' });
        await name.or(manual).first().waitFor({ timeout: 25_000 });
        if (!(await name.isVisible())) await manual.click();
        await name.fill(process.env.TESSERAFIN_E2E_USER ?? 'smokeadmin');
        await page
            .locator('#txtManualPassword')
            .fill(process.env.TESSERAFIN_E2E_PASSWORD ?? 'smokepass123');
        await page.getByRole('button', { name: 'Sign In' }).click();
        await page.waitForURL('**/#/home**', { timeout: 25_000 });

        await page.goto(`${ip}/web/#/mypreferencespasskeys`);
        await expect(
            page.getByText(
                `Passkeys work on http://localhost. You are on ${new URL(ip).origin}.`
            )
        ).toBeVisible({ timeout: 25_000 });
        await expect(
            page.getByRole('button', { name: 'Add a passkey' })
        ).toHaveCount(0);
        expect(localhostBaseUrl()).toContain('localhost');
    });
});
