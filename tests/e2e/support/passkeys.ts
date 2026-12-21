import type { APIRequestContext, Page } from '@playwright/test';

/**
 * RFC-0012 e2e support: passkeys need a domain name, so the browser talks to the e2e server as
 * `http://localhost:<port>` (a secure context with RP ID `localhost`) instead of `127.0.0.1`, and
 * Chromium's virtual authenticator stands in for the phone or laptop.
 */

export const USER = process.env.TESSERAFIN_E2E_USER ?? 'smokeadmin';
export const PASSWORD = process.env.TESSERAFIN_E2E_PASSWORD ?? 'smokepass123';

/** The e2e server, addressed by name. */
export function localhostBaseUrl(): string {
    const url = new URL(
        process.env.TESSERAFIN_E2E_BASE_URL ?? 'http://localhost:8096'
    );
    url.hostname = 'localhost';
    return url.origin;
}

const AUTH_HEADER =
    'MediaBrowser Client="Passkey e2e", Device="Playwright", DeviceId="passkey-e2e-admin", Version="1.0.0"';

async function adminToken(
    request: APIRequestContext,
    base: string
): Promise<string> {
    const response = await request.post(`${base}/Users/AuthenticateByName`, {
        headers: { Authorization: AUTH_HEADER },
        data: { Username: USER, Pw: PASSWORD }
    });
    if (!response.ok())
        throw new Error(`admin sign-in failed: ${response.status()}`);
    return (await response.json()).AccessToken as string;
}

/** Turns passkeys on for `localhost`, allowing exactly the e2e server's origin. */
export async function enablePasskeys(
    request: APIRequestContext,
    enabled = true
): Promise<void> {
    const base = localhostBaseUrl();
    const token = await adminToken(request, base);
    const headers = { Authorization: `${AUTH_HEADER}, Token="${token}"` };
    const config = await (
        await request.get(`${base}/System/Configuration`, { headers })
    ).json();
    config.PasskeysEnabled = enabled;
    config.PasskeyRelyingPartyId = enabled ? 'localhost' : null;
    config.PasskeyAllowedOrigins = enabled ? [base] : [];
    const saved = await request.post(`${base}/System/Configuration`, {
        headers,
        data: config
    });
    if (saved.status() !== 204)
        throw new Error(
            `enabling passkeys failed: ${saved.status()} ${await saved.text()}`
        );
}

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

/** Signs in with the password form, on the server addressed by name. */
export async function signInWithPassword(page: Page): Promise<void> {
    await page.goto(`${localhostBaseUrl()}/web/#/login`, {
        waitUntil: 'domcontentloaded'
    });
    const name = page.locator('#txtManualName');
    const manual = page.getByRole('button', { name: 'Manual Login' });
    await name.or(manual).first().waitFor({ timeout: 25_000 });
    if (!(await name.isVisible())) await manual.click();
    await name.fill(USER);
    await page.locator('#txtManualPassword').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**/#/home**', { timeout: 25_000 });
}
