import { expect, type Page } from '@playwright/test';

import { BASE_URL, PASSWORD, USER, withApi } from './server';

/**
 * RFC-0012 e2e support: passkeys need a domain name, so the browser talks to the e2e server as
 * `http://localhost:<port>` (a secure context with RP ID `localhost`) instead of `127.0.0.1`, and
 * Chromium's virtual authenticator stands in for the phone or laptop.
 */

/** The e2e server, addressed by name. */
export function localhostBaseUrl(): string {
    const url = new URL(BASE_URL);
    url.hostname = 'localhost';
    return url.origin;
}

/** Gives the server the domain `localhost`, which its passkeys need, or takes it away. */
export const enablePasskeys = (enabled = true) =>
    withApi(async ({ api }) => {
        const route = '/System/Configuration/network';
        const network = await (await api.get(route)).json();
        const saved = await api.post(route, {
            data: { ...network, Domain: enabled ? 'localhost' : '' }
        });
        expect(saved.status(), `POST ${route}`).toBe(204);
    });

/** Adds a platform authenticator that holds discoverable credentials and verifies the person. */
export async function addVirtualAuthenticator(page: Page): Promise<string> {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send(
        'WebAuthn.addVirtualAuthenticator',
        {
            options: {
                protocol: 'ctap2',
                transport: 'internal',
                hasResidentKey: true,
                hasUserVerification: true,
                isUserVerified: true,
                automaticPresenceSimulation: true
            }
        }
    );
    return authenticatorId;
}

/**
 * Signs in with the password form, on the server addressed by name unless another address is given.
 */
export async function signInWithPassword(
    page: Page,
    base = localhostBaseUrl()
): Promise<void> {
    await page.goto(`${base}/web/#/login`, { waitUntil: 'domcontentloaded' });
    const name = page.locator('#txtManualName');
    const manual = page.getByRole('button', { name: 'Manual Login' });
    await name.or(manual).first().waitFor({ timeout: 25_000 });
    if (!(await name.isVisible())) await manual.click();
    await name.fill(USER);
    await page.locator('#txtManualPassword').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**/#/home**', { timeout: 25_000 });
}
