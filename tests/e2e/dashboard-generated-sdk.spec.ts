import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { expectAuthenticatedOk, openDashboardRoute } from './support/calls';

/**
 * The API keys, logs and activity pages of the dashboard, against a real server: every call reaches it
 * authenticated and succeeds.
 */

test.describe('dashboard keys, logs and activity', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('API keys: list, create and revoke', async ({ page, request }) => {
        const appName = `step3-e2e-${Date.now()}`;

        await expectAuthenticatedOk(page, /\/Auth\/Keys$/i, 'GET', () =>
            openDashboardRoute(page, 'keys')
        );

        await page.getByRole('button', { name: 'New API Key' }).click();
        const prompt = page.getByRole('dialog');
        await prompt.getByRole('textbox').fill(appName);
        await expect(prompt.getByLabel('Allows')).toHaveValue('LibraryChanges');
        await expectAuthenticatedOk(page, /\/Auth\/Keys$/i, 'POST', () =>
            prompt.getByRole('button', { name: 'Create' }).click()
        );

        // The key is shown this once, in front of the list, with what to write in Sonarr.
        const shown = page.getByRole('dialog');
        const key = await shown.getByLabel('API Key').inputValue();
        const webhook = await shown.getByLabel('Webhook address').inputValue();
        const headers = {
            Authorization: `Basic ${Buffer.from(`any:${key}`).toString('base64')}`
        };
        const test = await request.post(webhook, {
            headers,
            data: { eventType: 'Test' }
        });
        expect(test.status()).toBe(204);
        const settings = await request.get(
            webhook.replace('Library/Media/Webhook', 'System/Configuration'),
            { headers: { Authorization: `MediaBrowser Token="${key}"` } }
        );
        expect(settings.status()).toBe(403);
        await shown.getByRole('button', { name: 'OK', exact: true }).click();

        const row = page.getByRole('row').filter({ hasText: appName });
        await expect(row).toHaveCount(1, { timeout: 15_000 });
        await expect(row).toContainText('Reporting changed files');

        await row.getByRole('button').click();
        const confirm = page.getByRole('dialog');
        await expectAuthenticatedOk(
            page,
            /\/Auth\/Keys\/[^/]+$/i,
            'DELETE',
            () => confirm.getByRole('button', { name: 'Delete' }).click()
        );
        await expect(row).toHaveCount(0, { timeout: 15_000 });
    });

    test('server logs: list and open one', async ({ page }) => {
        await expectAuthenticatedOk(page, /\/System\/Logs$/i, 'GET', () =>
            openDashboardRoute(page, 'logs')
        );

        const firstLog = page
            .getByRole('link', { name: /\.(log|txt)/i })
            .first();
        await expect(firstLog).toBeVisible({ timeout: 15_000 });

        const logResponse = await expectAuthenticatedOk(
            page,
            /\/System\/Logs\/Log$/i,
            'GET',
            () => firstLog.click()
        );
        expect((await logResponse.text()).length).toBeGreaterThan(0);
    });

    test('activity: entries load and render', async ({ page }) => {
        const response = await expectAuthenticatedOk(
            page,
            /\/System\/ActivityLog\/Entries$/i,
            'GET',
            () => openDashboardRoute(page, 'activity')
        );
        const body = (await response.json()) as { TotalRecordCount?: number };
        expect(
            body.TotalRecordCount ?? 0,
            'sign-in itself writes an activity entry'
        ).toBeGreaterThan(0);
        // At least one data row beyond the header row.
        await expect(page.getByRole('row').nth(1)).toBeVisible({
            timeout: 15_000
        });
    });
});
