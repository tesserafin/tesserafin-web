import { expect, test } from './support/origin-inventory';
import type { Browser, Page } from '@playwright/test';

/**
 * web#374 — the modern sign-in page, against a real server (`ci/serve-e2e.sh`).
 *
 * `auth-session.spec.ts` keeps the rejected-login contract (no session, visible error, nothing
 * echoed, recovery). This file proves what the page adds or moved: the user tiles and the manual
 * form, the show-password control, and a Quick Connect sign-in approved from a second browser
 * that is already signed in — the same journey a phone will make by scanning the code (slice 2).
 */

const USER = process.env.TESSERAFIN_E2E_USER ?? 'smokeadmin';
const PASSWORD = process.env.TESSERAFIN_E2E_PASSWORD ?? 'smokepass123';

const gotoLogin = async (page: Page) => {
    await page.goto('/#/login', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.rf-login')).toBeVisible({ timeout: 25_000 });
};

/** Opens the manual form whether the server lists its users or not. */
const openManualForm = async (page: Page) => {
    const name = page.locator('#txtManualName');
    const manual = page.getByRole('button', { name: 'Manual Login' });
    await expect(name.or(manual).first()).toBeVisible({ timeout: 25_000 });
    if (!(await name.isVisible())) await manual.click();
    await expect(name).toBeVisible();
};

const signIn = async (page: Page) => {
    await gotoLogin(page);
    await openManualForm(page);
    await page.locator('#txtManualName').fill(USER);
    await page.locator('#txtManualPassword').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**/#/home**', { timeout: 25_000 });
};

const newPage = async (browser: Browser) =>
    (await browser.newContext()).newPage();

test.describe('modern sign-in page (web#374)', () => {
    test('signs in from the manual form, with the fields a password manager expects', async ({
        page
    }) => {
        await gotoLogin(page);
        await openManualForm(page);
        await expect(page.locator('#txtManualName')).toHaveAttribute(
            'autocomplete',
            'username'
        );
        const password = page.locator('#txtManualPassword');
        await expect(password).toHaveAttribute(
            'autocomplete',
            'current-password'
        );

        await password.fill(PASSWORD);
        await expect(password).toHaveAttribute('type', 'password');
        await page.getByRole('button', { name: 'Show password' }).click();
        await expect(password).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'Hide password' }).click();
        await expect(password).toHaveAttribute('type', 'password');

        await page.locator('#txtManualName').fill(USER);
        await page
            .getByRole('button', { name: 'Sign In', exact: true })
            .click();
        await page.waitForURL('**/#/home**', { timeout: 25_000 });
    });

    test('the legacy sign-in view is gone', async ({ page }) => {
        await gotoLogin(page);
        await expect(
            page.locator('.manualLoginForm, .visualLoginForm')
        ).toHaveCount(0);
    });

    test('signs in with a Quick Connect code approved from a signed-in browser', async ({
        page,
        browser
    }) => {
        await gotoLogin(page);
        await page.getByRole('button', { name: 'Use Quick Connect' }).click();
        const codeText = page.locator('.rf-login-qc__code');
        await expect(codeText).toHaveText(/^\d{3} \d{3}$/, { timeout: 15_000 });
        await expect(page.locator('.rf-login-qc__expiry')).toContainText(
            /\d+:\d{2}/
        );
        const code = (await codeText.innerText()).replace(/\s/g, '');

        const approver = await newPage(browser);
        try {
            await signIn(approver);
            await approver.goto(`/#/quickconnect?code=${code}`, {
                waitUntil: 'domcontentloaded'
            });
            // The approval page names the requesting device before anything is authorized.
            await expect(approver.locator('#rf-qc-device')).toContainText(
                'Sign in',
                { timeout: 15_000 }
            );
            const authorized = approver.waitForResponse(
                (r) =>
                    /\/quickconnect\/authorize/i.test(r.url()) &&
                    r.status() === 200
            );
            await approver.getByRole('button', { name: 'Authorize' }).click();
            await authorized;
        } finally {
            await approver.context().close();
        }

        await page.waitForURL('**/#/home**', { timeout: 25_000 });
    });

    test('Quick Connect can be cancelled and leaves the page usable', async ({
        page
    }) => {
        await gotoLogin(page);
        await page.getByRole('button', { name: 'Use Quick Connect' }).click();
        await expect(page.locator('.rf-login-qc__code')).toBeVisible({
            timeout: 15_000
        });
        await page
            .locator('.rf-login-qc')
            .getByRole('button', { name: 'Cancel' })
            .click();
        await expect(
            page.getByRole('button', { name: 'Use Quick Connect' })
        ).toBeVisible();
    });

    test('signs in by scanning the QR code from a phone that signs in first', async ({
        browser
    }) => {
        // The QR code only appears for an address a phone can reach, never loopback.
        const lan = process.env.TESSERAFIN_E2E_LAN_URL;
        test.skip(
            !lan,
            'TESSERAFIN_E2E_LAN_URL (a non-loopback server address) is not set'
        );

        const tv = await (await browser.newContext({ baseURL: lan })).newPage();
        const phone = await (
            await browser.newContext({
                baseURL: lan,
                viewport: { width: 390, height: 844 },
                isMobile: true,
                hasTouch: true
            })
        ).newPage();
        try {
            await gotoLogin(tv);
            await tv.getByRole('button', { name: 'Use Quick Connect' }).click();
            const qr = tv.locator('.rf-login-qc svg[role="img"]');
            await expect(qr).toBeVisible({ timeout: 15_000 });
            const target = (await qr.getAttribute('data-rf-qr-value')) ?? '';
            const code = (
                await tv.locator('.rf-login-qc__code').innerText()
            ).replace(/\s/g, '');
            expect(target).toBe(`${lan}/web/#/quickconnect?code=${code}`);

            // The phone is signed out: the link sends it through sign-in and back.
            await phone.goto(target, { waitUntil: 'domcontentloaded' });
            await openManualForm(phone);
            await phone.locator('#txtManualName').fill(USER);
            await phone.locator('#txtManualPassword').fill(PASSWORD);
            await phone
                .getByRole('button', { name: 'Sign In', exact: true })
                .click();
            await expect(phone.locator('#rf-qc-device')).toContainText(
                'Sign in',
                {
                    timeout: 25_000
                }
            );
            await phone.getByRole('button', { name: 'Authorize' }).click();
            await expect(phone.getByRole('status')).toBeVisible();

            await tv.waitForURL('**/#/home**', { timeout: 25_000 });
        } finally {
            await tv.context().close();
            await phone.context().close();
        }
    });

    test('a refused code leaves the waiting device signed out', async ({
        page,
        browser
    }) => {
        await gotoLogin(page);
        await page.getByRole('button', { name: 'Use Quick Connect' }).click();
        const codeText = page.locator('.rf-login-qc__code');
        await expect(codeText).toHaveText(/^\d{3} \d{3}$/, { timeout: 15_000 });
        const code = (await codeText.innerText()).replace(/\s/g, '');

        const approver = await newPage(browser);
        try {
            await signIn(approver);
            await approver.goto(`/#/quickconnect?code=${code}`, {
                waitUntil: 'domcontentloaded'
            });
            await expect(approver.locator('#rf-qc-device')).toBeVisible({
                timeout: 15_000
            });
            await approver.getByRole('button', { name: 'Refuse' }).click();
            await expect(
                approver.getByText('Refused. That device stays signed out.')
            ).toBeVisible();
        } finally {
            await approver.context().close();
        }

        // Several polls later the waiting device is still on the sign-in page, code shown.
        await page.waitForTimeout(6_000);
        await expect(page).toHaveURL(/#\/login/);
        await expect(codeText).toBeVisible();
    });
});
