import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { openDashboardRoute, waitAuthenticatedOk } from './support/calls';

/**
 * The configuration pages of the dashboard (general, networking, branding, backups) and the item counts
 * of its home, against a real server: every call reaches it authenticated and succeeds.
 *
 * Restart, shutdown and the restore of a backup are left out: they would stop the server.
 */

/** A 1x1 PNG. */
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
);

test.describe('dashboard configuration pages', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('dashboard home: item counts load', async ({ page }) => {
        const counts = waitAuthenticatedOk(page, /\/Items\/Counts$/i, 'GET');
        await openDashboardRoute(page, '');
        await counts;
    });

    test('general settings: localization options load, Save writes the configuration', async ({
        page
    }) => {
        const options = waitAuthenticatedOk(
            page,
            /\/Localization\/Options$/i,
            'GET'
        );
        await openDashboardRoute(page, 'settings');
        await options;
        const general = page.locator('#dashboardGeneralPage');
        const save = general.getByRole('button', { name: 'Save' });
        await expect(save).toBeVisible({ timeout: 15_000 });
        await expect(general.locator('[name="CachePath"]')).toBeHidden();
        const saved = waitAuthenticatedOk(
            page,
            /\/System\/Configuration$/i,
            'POST'
        );
        await save.click();
        await saved;
        await expect(general.getByText('Settings saved.')).toBeVisible();
    });

    test('networking: the access from outside is saved and followed, a wrong certificate is refused', async ({
        page
    }) => {
        await openDashboardRoute(page, 'networking');
        const networking = page.locator('#networkingPage');
        const access = networking.getByRole('switch', {
            name: 'Allow access from outside your home'
        });
        await expect(access).not.toBeChecked({ timeout: 15_000 });

        const failure = networking.getByText("Let's Encrypt does not answer.");
        for (const isOn of [true, false]) {
            await access.setChecked(isOn);
            // With a domain, the server asks nobody for its address on the Internet.
            if (isOn)
                await networking
                    .getByLabel('Your domain')
                    .fill('https://media.example.org/');
            const saved = waitAuthenticatedOk(
                page,
                /\/System\/Configuration\/network$/i,
                'POST'
            );
            await networking.getByRole('button', { name: 'Save' }).click();
            await saved;
            await expect(networking.getByText('Settings saved.')).toBeVisible();
            // The server of the tests has no certificate authority.
            await expect(failure).toBeVisible({
                visible: isOn,
                timeout: 30_000
            });
            await page.reload();
            await expect(access).toBeChecked({
                checked: isOn,
                timeout: 15_000
            });
        }
        await access.setChecked(true);
        await expect(networking.getByLabel('Your domain')).toHaveValue(
            'media.example.org'
        );
        await access.setChecked(false);

        await page.evaluate(() => localStorage.setItem('expertMode', 'true'));
        await page.reload();
        await networking
            .getByLabel('Your own certificate')
            .fill('/nowhere/own.pfx');
        await networking.getByRole('button', { name: 'Save' }).click();
        await expect(
            networking.getByText('Some settings were not saved.')
        ).toBeVisible();
        await page.reload();
        await expect(networking.getByLabel('Your own certificate')).toHaveValue(
            ''
        );
    });

    test('branding: splash screen upload, delete and Save', async ({
        page
    }) => {
        // The branding options are already cached: CustomCss loads them (same query key) at startup.
        await openDashboardRoute(page, 'branding');
        const brandingPage = page.locator('#brandingPage');
        const enable = brandingPage.getByRole('switch', {
            name: 'Enable the splash screen image'
        });
        await expect(enable).toBeVisible({ timeout: 15_000 });
        if (!(await enable.isChecked())) {
            const enabled = waitAuthenticatedOk(
                page,
                /\/System\/Configuration\/branding$/i,
                'POST'
            );
            await enable.check();
            await enabled;
        }

        const uploaded = waitAuthenticatedOk(
            page,
            /\/Branding\/Splashscreen$/i,
            'POST'
        );
        await brandingPage.locator('input[type="file"]').setInputFiles({
            name: 'splash.png',
            mimeType: 'image/png',
            buffer: PNG
        });
        await uploaded;

        // After a delete the page points the preview back at the server's splash screen URL.
        const deleted = waitAuthenticatedOk(
            page,
            /\/Branding\/Splashscreen$/i,
            'DELETE'
        );
        const preview = page.waitForRequest(
            (req) =>
                /\/Branding\/Splashscreen$/i.test(
                    new URL(req.url()).pathname
                ) &&
                req.method() === 'GET' &&
                new URL(req.url()).searchParams.has('t'),
            { timeout: 15_000 }
        );
        await brandingPage
            .getByRole('button', { name: 'Delete Custom Image' })
            .click();
        await deleted;
        const previewUrl = new URL((await preview).url());
        expect(previewUrl.searchParams.has('api_key')).toBe(false);

        const saved = waitAuthenticatedOk(
            page,
            /\/System\/Configuration\/branding$/i,
            'POST'
        );
        await brandingPage.getByRole('button', { name: 'Save' }).click();
        await saved;
    });

    test('backups: list and create a backup', async ({ page }) => {
        test.setTimeout(120_000);
        const listed = waitAuthenticatedOk(page, /\/Backup$/i, 'GET');
        await openDashboardRoute(page, 'backups');
        await listed;

        await page.getByRole('button', { name: 'Create Backup' }).click();
        const created = waitAuthenticatedOk(page, /\/Backup\/Create$/i, 'POST');
        // The options form, then the warning about running tasks.
        for (let i = 0; i < 2; i++) {
            const create = page
                .getByRole('dialog')
                .getByRole('button', { name: 'Create', exact: true });
            if (await create.isVisible().catch(() => false)) {
                await create.click();
            }
            await page.waitForTimeout(500);
        }
        await created;
    });
});
