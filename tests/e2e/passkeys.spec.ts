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

    test('a person signs in with a passkey from autofill, then from the button, without a name or password', async ({
        page
    }) => {
        await addVirtualAuthenticator(page);
        await signInWithPassword(page);
        await page.goto(`${localhostBaseUrl()}/web/#/mypreferencespasskeys`);
        await page.getByRole('button', { name: 'Add a passkey' }).click();
        await expect(page.getByRole('status')).toHaveText('Passkey added.', {
            timeout: 25_000
        });

        const passkeySignIn = () =>
            page.waitForResponse(
                (r) =>
                    r.url().endsWith('/Users/AuthenticateWithPasskey') &&
                    r.request().method() === 'POST',
                { timeout: 25_000 }
            );
        const signOut = async () => {
            await page.locator('.rf-user-menu-button').click();
            await page.getByRole('menuitem', { name: 'Sign Out' }).click();
        };

        // Autofill: the sign-in page holds a conditional request open; the virtual authenticator answers it
        // the way a person picking their passkey in the username field's suggestions would.
        let signedIn = passkeySignIn();
        await signOut();
        expect((await signedIn).status()).toBe(200);
        await page.waitForURL('**/#/home**', { timeout: 25_000 });

        // The button, in a browser without passkey autofill.
        await page.addInitScript(() => {
            PublicKeyCredential.isConditionalMediationAvailable = async () =>
                false;
        });
        await signOut();
        await page.waitForURL('**/#/login**', { timeout: 25_000 });
        await page.reload();
        await expect(page.locator('#txtManualName')).toHaveAttribute(
            'autocomplete',
            'username'
        );
        signedIn = passkeySignIn();
        await page
            .getByRole('button', { name: 'Sign in with a passkey' })
            .click();
        expect((await signedIn).status()).toBe(200);
        await page.waitForURL('**/#/home**', { timeout: 25_000 });

        // The passkey now shows its last use.
        await page.goto(`${localhostBaseUrl()}/web/#/mypreferencespasskeys`);
        await expect(page.locator('[data-rf-passkey]')).toContainText(
            'Last used',
            { timeout: 25_000 }
        );

        // A passkey the server no longer knows is refused like a wrong password, and nothing else.
        await page.getByRole('button', { name: /^Delete passkey: / }).click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete' })
            .click();
        await expect(page.getByText('You have no passkeys yet.')).toBeVisible();
        await signOut();
        await page.waitForURL('**/#/login**', { timeout: 25_000 });
        signedIn = passkeySignIn();
        await page
            .getByRole('button', { name: 'Sign in with a passkey' })
            .click();
        expect((await signedIn).status()).toBe(401);
        await expect(page.getByRole('alert').first()).toHaveText(
            'Invalid username or password. Please try again.'
        );
        expect(page.url()).toContain('#/login');
    });

    test('on an address that is not the passkey domain, the page explains instead of offering Add', async ({
        page
    }) => {
        const ip =
            process.env.TESSERAFIN_E2E_BASE_URL ?? 'http://127.0.0.1:8096';
        await page.goto(`${ip}/web/#/login`, { waitUntil: 'domcontentloaded' });
        // The sign-in page shows nothing about passkeys there (RFC-0012 §5.1).
        await expect(page.locator('.rf-login')).toBeVisible({
            timeout: 25_000
        });
        await expect(
            page.getByRole('button', { name: 'Sign in with a passkey' })
        ).toHaveCount(0);
        const name = page.locator('#txtManualName');
        const manual = page.getByRole('button', { name: 'Manual Login' });
        await name.or(manual).first().waitFor({ timeout: 25_000 });
        if (!(await name.isVisible())) await manual.click();
        await name.fill(process.env.TESSERAFIN_E2E_USER ?? 'smokeadmin');
        await page
            .locator('#txtManualPassword')
            .fill(process.env.TESSERAFIN_E2E_PASSWORD ?? 'smokepass123');
        await page
            .getByRole('button', { name: 'Sign In', exact: true })
            .click();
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
