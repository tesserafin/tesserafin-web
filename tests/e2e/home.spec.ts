import { signIn } from './support/b2';
import { expect, test } from '../support/test';

/** The home page, and the two pages of what the viewer chose. */
test.describe('home', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page);
    });

    test('shows the home sections after sign-in', async ({ page }) => {
        const main = page.getByRole('main');
        await expect(main.getByText(/mes médias|my media/i)).toBeVisible();
        // A title shows while its section still loads: wait for each to end, on shelves, on
        // nothing or on an error.
        await expect(
            main.locator('[data-rf-slot="state-loading"]'),
            'no section may load for ever'
        ).toHaveCount(0, { timeout: 30_000 });
        await expect(
            main
                .locator(
                    '[data-rf-slot="media-shelf"], [data-rf-slot="state-empty"], [data-rf-slot="state-error"]'
                )
                .first()
        ).toBeVisible();
    });

    for (const [address, name] of [
        ['favorites', /^(favorites|favoris)$/i],
        ['watchlist', /^(watchlist|à voir)$/i]
    ] as const)
        test(`the navigation leads to ${address}, and says so`, async ({
            page
        }) => {
            const link = page.getByRole('link', { name }).first();
            await link.click();
            await expect(page).toHaveURL(new RegExp(`#/${address}$`));
            await expect(link).toHaveAttribute('aria-current', 'page');
            await expect(
                page.getByRole('main').getByRole('heading', { level: 1, name })
            ).toBeVisible();
        });
});
