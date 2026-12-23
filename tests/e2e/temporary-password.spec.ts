import { expect, test } from '@playwright/test';
import { loginForm, navHome } from './support/b2';
import { withApi } from './support/server';

test.use({ trace: 'off', screenshot: 'off' });

test('a temporary password must be replaced before entering the shell', async ({
    page
}) => {
    const name = `temporary-${Date.now()}`;
    const temporary = 'Temporary-606!';
    await withApi(async ({ api }) => {
        const created = await api.post('/Users/New', {
            data: { Name: name, Password: temporary, MustUpdatePassword: true }
        });
        expect(created.ok()).toBeTruthy();
        const { Id } = await created.json();
        try {
            await page.goto('/', { waitUntil: 'domcontentloaded' });
            const form = loginForm(page);
            await form.name.fill(name);
            await form.password.fill(temporary);
            await form.submit.click();
            const dialog = page.locator(
                'dialog[aria-labelledby="temporary-password-title"]'
            );
            await expect(dialog).toBeVisible({ timeout: 15_000 });
            await expect(navHome(page)).not.toBeVisible();
            const fields = dialog.locator('input');
            await fields.nth(0).fill(temporary);
            await fields.nth(1).fill('Personal-606!');
            await fields.nth(2).fill('Personal-606!');
            await dialog.locator('button[type="submit"]').click();
            await expect(navHome(page)).toBeVisible({ timeout: 25_000 });
            await expect(dialog).toHaveCount(0);
        } finally {
            await api.delete(`/Users/${Id}`);
        }
    });
});
