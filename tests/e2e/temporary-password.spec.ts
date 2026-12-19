import { expect, test } from '@playwright/test';
import { AUTH_HEADER, navHome, PASSWORD, USER } from './support/b2';

test.use({ trace: 'off', screenshot: 'off' });

test('a temporary password must be replaced before entering the shell', async ({
    request,
    page
}) => {
    const login = await request.post('/Users/AuthenticateByName', {
        headers: { Authorization: AUTH_HEADER },
        data: { Username: USER, Pw: PASSWORD }
    });
    expect(login.ok()).toBeTruthy();
    const headers = {
        Authorization:
            AUTH_HEADER + ', Token="' + (await login.json()).AccessToken + '"'
    };
    const name = 'temporary-' + Date.now();
    const temporary = 'Temporary-606!';
    const created = await request.post('/Users/New', {
        headers,
        data: { Name: name, Password: temporary, MustUpdatePassword: true }
    });
    expect(created.ok()).toBeTruthy();
    const { Id } = await created.json();
    try {
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await page.locator('#txtManualName:visible').fill(name);
        await page.locator('#txtManualPassword:visible').fill(temporary);
        await page.locator('button[type="submit"]:visible').first().click();
        const dialog = page.locator(
            'dialog[aria-labelledby="temporary-password-title"]'
        );
        await expect(dialog).toBeVisible({ timeout: 15000 });
        await expect(navHome(page)).not.toBeVisible();
        const fields = dialog.locator('input');
        await fields.nth(0).fill(temporary);
        await fields.nth(1).fill('Personal-606!');
        await fields.nth(2).fill('Personal-606!');
        await dialog.locator('button[type="submit"]').click();
        await expect(navHome(page)).toBeVisible({ timeout: 25000 });
        await expect(dialog).toHaveCount(0);
    } finally {
        await request.delete('/Users/' + Id, { headers });
    }
});
