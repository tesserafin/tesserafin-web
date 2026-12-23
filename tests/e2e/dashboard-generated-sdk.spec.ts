import { expect, test } from '@playwright/test';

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

    test('API keys: list, create and revoke', async ({ page }) => {
        const appName = `step3-e2e-${Date.now()}`;

        await expectAuthenticatedOk(page, /\/Auth\/Keys$/i, 'GET', () =>
            openDashboardRoute(page, 'keys')
        );

        await page.getByRole('button', { name: 'New API Key' }).click();
        const prompt = page.getByRole('dialog');
        await prompt.getByRole('textbox').fill(appName);
        await expectAuthenticatedOk(page, /\/Auth\/Keys$/i, 'POST', () =>
            prompt.getByRole('button', { name: 'Create' }).click()
        );

        const row = page.getByRole('row').filter({ hasText: appName });
        await expect(row).toHaveCount(1, { timeout: 15_000 });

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

    test('server logs: list, open one, save the slow-response setting', async ({
        page
    }) => {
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

        await expectAuthenticatedOk(page, /\/System\/Logs$/i, 'GET', () =>
            openDashboardRoute(page, 'logs')
        );
        await expect(page.getByRole('button', { name: 'Save' })).toBeVisible({
            timeout: 15_000
        });
        await expectAuthenticatedOk(
            page,
            /\/System\/Configuration$/i,
            'POST',
            () => page.getByRole('button', { name: 'Save' }).click()
        );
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
