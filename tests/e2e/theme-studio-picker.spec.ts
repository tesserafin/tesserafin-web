import { expect, test } from '../support/test';
import { signIn } from './support/b2';

test('pick a preview component, edit, return and undo without applying', async ({
    page
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.goto('/web/index.html#/themestudio');
    const button = (name: string) =>
        page.getByRole('button', { name, exact: true });
    await button('Copy Tesserafin Classic').click();
    const picker = button('Pick component');
    const preview = page.frameLocator('[data-testid="theme-studio-preview"]');
    const card = preview.locator('[data-rf-slot="media-card"]').first();
    await picker.click();
    await card.hover();
    await expect(card).toHaveAttribute('data-studio-highlight', '');
    await card.click();
    await expect(
        page.locator('[data-studio-settings="mediaCard"]')
    ).toBeFocused();
    await expect(button('Undo')).toBeDisabled();
    await page
        .locator('select[name="presentation-media-card-title-placement"]')
        .selectOption('overlay');
    await expect(card).toHaveAttribute('data-rf-title-placement', 'overlay');
    // The theme of this device is another one, and stays so.
    await expect(preview.locator('html')).toHaveAttribute(
        'data-rf-theme',
        /^own\./
    );
    await expect(page.locator('html')).not.toHaveAttribute(
        'data-rf-theme',
        /^own\./
    );
    await button('Back to preview').click();
    await expect(picker).toBeFocused();
    await button('Undo').click();
    await expect(card).toHaveAttribute('data-rf-title-placement', 'below');
    await page.setViewportSize({ width: 390, height: 850 });
    await picker.click();
    await page.keyboard.press('Escape');
    await expect(picker).toBeFocused();
    await page.getByLabel('Go to settings').selectOption({ label: 'Header' });
    await expect(page.locator('[data-studio-settings="header"]')).toBeFocused();
    await button('Back to preview').click();
    await expect(picker).toBeInViewport();
});
