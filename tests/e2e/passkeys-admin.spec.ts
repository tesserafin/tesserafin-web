import { expect, test } from '@playwright/test';

import {
    addVirtualAuthenticator,
    enablePasskeys,
    localhostBaseUrl,
    PASSWORD,
    signInWithPassword,
    USER
} from './support/passkeys';

/**
 * RFC-0012 P5: what an administrator sees, in a real Chromium against a real server
 * (`ci/serve-e2e.sh`): the passkey domain in Dashboard → General with its live check, and a user's
 * passkeys in Dashboard → Users, revoked for good.
 */

test.describe.configure({ mode: 'serial' });

const AUTH =
    'MediaBrowser Client="Passkey e2e", Device="Playwright", DeviceId="passkey-e2e-admin-p5", Version="1.0.0"';

test.describe('passkeys in the dashboard (RFC-0012 P5)', () => {
    test.afterAll(async ({ request }) => {
        await enablePasskeys(request, false);
    });

    test('an administrator turns passkeys on for this address, with a live check, and the server keeps it', async ({
        page,
        request
    }) => {
        await enablePasskeys(request, false);
        await signInWithPassword(page);
        await page.goto(`${localhostBaseUrl()}/web/#/dashboard/settings`);
        const enable = page.getByLabel('Let people sign in with passkeys');
        await expect(enable).toBeVisible({ timeout: 25_000 });
        await enable.check();

        const save = page.getByRole('button', { name: 'Save', exact: true });
        await expect(save).toBeDisabled();
        const domain = page.getByLabel('Passkey domain');
        await domain.fill('192.168.1.20');
        await expect(
            page.getByText(
                "Passkeys cannot belong to an IP address: use the server's domain name."
            )
        ).toBeVisible();
        await expect(save).toBeDisabled();

        // localhost without a list means http://localhost with no port: not this page.
        await domain.fill('localhost');
        const here = localhostBaseUrl();
        await expect(page.locator('[data-rf-passkey-check]')).toHaveText(
            `Passkeys will work on http://localhost. This page is ${here}: people who sign in here will not be offered them.`
        );
        await page.getByLabel('Addresses allowed to use passkeys').fill(here);
        await expect(page.locator('[data-rf-passkey-check]')).toHaveText(
            `Passkeys will work on this page (${here}).`
        );

        await save.click();
        await expect(page.getByText('Settings saved.')).toBeVisible({
            timeout: 25_000
        });

        const info = await (
            await request.get(`${here}/System/Info/Public`)
        ).json();
        expect(info.PasskeysEnabled).toBe(true);
        expect(info.PasskeyRelyingPartyId).toBe('localhost');
    });

    test("an administrator sees a user's passkeys and revokes them, which ends passkey sign-in", async ({
        page,
        request
    }) => {
        await enablePasskeys(request);
        await addVirtualAuthenticator(page);
        await signInWithPassword(page);
        const addPasskey = async () => {
            await page.goto(
                `${localhostBaseUrl()}/web/#/mypreferencespasskeys`
            );
            await page.getByRole('button', { name: 'Add a passkey' }).click();
            await expect(page.getByRole('status')).toHaveText(
                'Passkey added.',
                { timeout: 25_000 }
            );
        };
        // One authenticator holds one passkey per account: a second Add on it is refused, plainly.
        await addPasskey();
        await page.getByRole('button', { name: 'Add a passkey' }).click();
        await expect(page.getByRole('alert')).toHaveText(
            'This device already has a passkey for your account.'
        );

        const auth = await request.post(
            `${localhostBaseUrl()}/Users/AuthenticateByName`,
            {
                headers: { Authorization: AUTH },
                data: { Username: USER, Pw: PASSWORD }
            }
        );
        const userId = (await auth.json()).User.Id as string;
        const userPasskeys = `${localhostBaseUrl()}/web/#/dashboard/users/${userId}/passkeys`;
        const items = page.locator('.rf-user-passkeys [data-rf-passkey]');

        await page.goto(userPasskeys);
        await expect(items).toHaveCount(1, { timeout: 25_000 });
        await items
            .first()
            .getByRole('button', { name: /^Revoke: / })
            .click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Revoke' })
            .click();
        await expect(
            page.getByText('This user has no passkeys.')
        ).toBeVisible();

        // Once revoked, the same authenticator may register again; then Revoke all.
        await addPasskey();
        await page.goto(userPasskeys);
        await expect(items).toHaveCount(1, { timeout: 25_000 });
        await page.getByRole('button', { name: 'Revoke all passkeys' }).click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Revoke' })
            .click();
        await expect(
            page.getByText('This user has no passkeys.')
        ).toBeVisible();

        // The authenticator still holds its passkey: the server refuses it now.
        await page.addInitScript(() => {
            PublicKeyCredential.isConditionalMediationAvailable = async () =>
                false;
        });
        await page.locator('.rf-user-menu-button').click();
        await page.getByRole('menuitem', { name: 'Sign Out' }).click();
        await page.waitForURL('**/#/login**', { timeout: 25_000 });
        await page.reload();
        const refused = page.waitForResponse(
            (r) =>
                r.url().endsWith('/Users/AuthenticateWithPasskey') &&
                r.request().method() === 'POST'
        );
        await page
            .getByRole('button', { name: 'Sign in with a passkey' })
            .click();
        expect((await refused).status()).toBe(401);
        expect(page.url()).toContain('#/login');
    });
});
