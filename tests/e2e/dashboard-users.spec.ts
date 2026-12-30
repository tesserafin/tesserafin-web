import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { openDashboardRoute, waitAuthenticatedOk } from './support/calls';

/**
 * A user's whole life in the dashboard (add, profile, delete), against a real server: every call reaches it
 * authenticated and succeeds, and the page shows again what was saved.
 */

const userPolicy = (userId: string) =>
    new RegExp(`/Users/${userId}/Policy$`, 'i');

test('users: add with one library, edit the profile, then delete', async ({
    page
}) => {
    test.setTimeout(120_000);
    await signIn(page);
    const name = `step3-user-${Date.now()}`;

    // Add: the user sees only the libraries that are ticked.
    const folders = waitAuthenticatedOk(
        page,
        /\/Library\/MediaFolders$/i,
        'GET'
    );
    await openDashboardRoute(page, 'users/add');
    await folders;
    await page.locator('[name="Name"]').fill(name);
    await page.locator('[name="EnableAllFolders"]').uncheck();
    const libraries = page.locator('[name="EnabledFolders"]');
    await expect(libraries.first()).toBeVisible();
    const count = await libraries.count();
    for (let index = 1; index < count; index++) {
        await libraries.nth(index).uncheck();
    }
    const library = await libraries.first().inputValue();
    const created = waitAuthenticatedOk(page, /\/Users\/New$/i, 'POST');
    const policy = waitAuthenticatedOk(
        page,
        /\/Users\/[^/]+\/Policy$/i,
        'POST'
    );
    await page.locator('#newUserPage button[type="submit"]').click();
    const userId = ((await (await created).json()) as { Id: string }).Id;
    expect((await policy).request().postDataJSON()).toMatchObject({
        EnableAllFolders: false,
        EnabledFolders: [library]
    });
    await page.waitForURL(`**/dashboard/users/${userId}/profile`, {
        timeout: 15_000
    });

    // Profile: the page shows what was chosen, and saves the name and the rights together.
    const profile = page.locator('#usersEditPage');
    await expect(profile.locator('[name="EnableAllFolders"]')).not.toBeChecked({
        timeout: 15_000
    });
    await expect(
        profile.locator(`[name="EnabledFolders"][value="${library}"]`)
    ).toBeChecked();
    await profile.locator('[name="Name"]').fill(`${name}-2`);
    await profile.locator('[name="EnableContentDownloading"]').uncheck();
    await profile.getByRole('combobox').first().click();
    await page.getByRole('option').nth(1).click();
    const profilePolicy = waitAuthenticatedOk(page, userPolicy(userId), 'POST');
    // updateUser is `POST /Users?userId=…`.
    const renamed = waitAuthenticatedOk(page, /\/Users$/i, 'POST');
    await profile.locator('button[type="submit"]').click();
    const saved = (await profilePolicy).request().postDataJSON();
    expect(saved).toMatchObject({
        EnableAllFolders: false,
        EnabledFolders: [library],
        EnableContentDownloading: false
    });
    expect(saved.MaxParentalRating).not.toBeNull();
    await renamed;
    await expect(profile.getByRole('alert')).toBeVisible();
    await expect(
        profile.getByRole('heading', { name: `${name}-2` })
    ).toBeVisible();

    await page.reload();
    await expect(
        profile.locator('[name="EnableContentDownloading"]')
    ).not.toBeChecked({ timeout: 15_000 });
    await expect(profile.locator('[name="MaxAge"]')).toHaveValue(
        [saved.MaxParentalRating, saved.MaxParentalSubRating]
            .filter((score) => score !== null)
            .join('.')
    );

    // Delete from the users list.
    await openDashboardRoute(page, 'users');
    const card = page.locator(`.card[data-userid="${userId}"]`);
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.locator('.btnUserMenu').click();
    await page
        .locator('.actionSheetMenuItem')
        .filter({ hasText: 'Delete' })
        .click();
    const deleted = waitAuthenticatedOk(
        page,
        new RegExp(`/Users/${userId}$`, 'i'),
        'DELETE'
    );
    await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Delete' })
        .click();
    await deleted;
    await expect(card).toHaveCount(0, { timeout: 15_000 });
});
