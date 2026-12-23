import { signIn } from './support/b2';
import { expect, test } from './support/origin-inventory';

/** The home page: its sections, and its tab strip from the keyboard and in the address. */
test.describe('home', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('shows the home sections after sign-in', async ({ page }) => {
        await expect(
            page.getByRole('tab', { name: /accueil|home/i })
        ).toBeVisible();
        await expect(
            page.getByRole('tab', { name: /favoris|favorites/i })
        ).toBeVisible();

        const panel = page.getByRole('tabpanel');
        await expect(panel.getByText(/mes médias|my media/i)).toBeVisible();
        // A title shows while its section still loads: wait for each to end, on shelves, on
        // nothing or on an error.
        await expect(
            panel.locator('[data-rf-slot="state-loading"]'),
            'no section may load for ever'
        ).toHaveCount(0, { timeout: 30_000 });
        await expect(
            panel
                .locator(
                    '[data-rf-slot="media-shelf"], [data-rf-slot="state-empty"], [data-rf-slot="state-error"]'
                )
                .first()
        ).toBeVisible();
    });

    test('switches to favorites and syncs the ?tab= url param', async ({
        page
    }) => {
        await page.getByRole('tab', { name: /favoris|favorites/i }).click();
        await expect(page).toHaveURL(/tab=1/);

        await page.getByRole('tab', { name: /accueil|home/i }).click();
        await expect(page).toHaveURL(/tab=0/);
    });

    test('tab strip is keyboard operable (arrow keys, roving tabindex)', async ({
        page
    }) => {
        const homeTab = page.getByRole('tab', { name: /accueil|home/i });
        const favoritesTab = page.getByRole('tab', {
            name: /favoris|favorites/i
        });

        await homeTab.focus();
        await expect(homeTab).toBeFocused();

        await page.keyboard.press('ArrowRight');
        await expect(favoritesTab).toBeFocused();

        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/tab=1/);
    });
});
