import { expect, test } from '../support/test';
import {
    addVirtualAuthenticator,
    enablePasskeys,
    localhostBaseUrl,
    signInWithPassword
} from './support/passkeys';
import { adminUserId } from './support/server';

/**
 * RFC-0012 P5: what an administrator sees, in a real Chromium against a real server
 * (`ci/serve-e2e.sh`): a user's passkeys in Dashboard → Users, revoked for good.
 */

test.describe.configure({ mode: 'serial' });

test.describe('passkeys in the dashboard (RFC-0012 P5)', () => {
    test.afterAll(() => enablePasskeys(false));

    test("an administrator sees a user's passkeys and revokes them, which ends passkey sign-in", async ({
        page
    }) => {
        await enablePasskeys();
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

        const userId = await adminUserId();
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
