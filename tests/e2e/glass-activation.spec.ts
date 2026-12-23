import type { Page } from '@playwright/test';
import { signIn } from './support/b2';
import { expect, test } from './support/origin-inventory';
import { adminUserId } from './support/server';

/**
 * A user can get to Glass: the theme picker offers it, choosing it applies it, and it survives a
 * reload. `glass-interaction-profiles.spec.ts` and `glass-light-and-sidebar.spec.ts` prove what the
 * browser computes for it, without a server.
 */

test.describe('Tesserafin Glass: activation', () => {
    let userId = '';

    test.beforeAll(async () => {
        userId = await adminUserId();
    });

    /**
     * The theme picker is a MUI `Select` (`DisplayPreferences.tsx`), not a native `<select>`: it
     * renders a `combobox` plus a hidden input, and its options exist in the DOM only while the
     * listbox is open. Hence the open/read/choose dance below rather than `selectOption`.
     *
     * `~=` rather than `=`: MUI sets `aria-labelledby` to a *space-separated* list of ids, so an
     * exact-value match never selects this element even when it is on the page.
     */
    const THEME_COMBOBOX = '[aria-labelledby~="display-settings-theme-label"]';

    /**
     * The preferences route is served by the legacy controller and needs both its `userId` query
     * parameter and an in-app (hash) navigation: a `goto` + `reload` straight at the bare path
     * boots into an empty `<main>`, which is what an earlier version of this spec was timing out
     * against.
     */
    const gotoDisplayPreferences = async (page: Page) => {
        await page.evaluate((id) => {
            window.location.hash = `#/mypreferencesdisplay?userId=${id}`;
        }, userId);
        await expect(page.locator(THEME_COMBOBOX).first()).toBeVisible({
            timeout: 20_000
        });
    };

    const openThemePicker = async (page: Page) => {
        await page.locator(THEME_COMBOBOX).first().click();
        await expect(page.locator('[role="listbox"]')).toBeVisible({
            timeout: 10_000
        });
    };

    const chooseTheme = async (page: Page, themeId: string) => {
        await openThemePicker(page);
        await page.locator(`[role="option"][data-value="${themeId}"]`).click();
        await expect(page.locator('[role="listbox"]')).toBeHidden({
            timeout: 10_000
        });
    };

    const save = async (page: Page) => {
        await page.getByRole('button', { name: /save/i }).first().click();
    };

    const readBlurToken = (page: Page): Promise<string> =>
        page.evaluate(() =>
            getComputedStyle(document.documentElement)
                .getPropertyValue('--rf-blur-md')
                .trim()
        );

    const expectBlurToken = async (page: Page, pattern: RegExp) => {
        await expect
            .poll(() => readBlurToken(page), { timeout: 20_000 })
            .toMatch(pattern);
    };

    test('offers both Glass modes in the real theme picker', async ({
        page
    }) => {
        await signIn(page);
        await gotoDisplayPreferences(page);

        await openThemePicker(page);
        const options = await page
            .locator('[role="option"]')
            .evaluateAll((nodes) =>
                nodes.map((node) => ({
                    value: (node as HTMLElement).dataset.value,
                    label: node.textContent?.trim()
                }))
            );

        // The activation itself, observed where a user would see it. While Glass was
        // `experimental`, `getSelectableThemes()` filtered both of these out.
        expect(options.map((option) => option.value)).toContain(
            'official.glass'
        );
        expect(options.map((option) => option.value)).toContain(
            'official.glass.light'
        );
        // The visible label carries the experimental badge's text ("Experimental") appended by
        // the picker — G18b-1 ships Glass badged, not bare — so match on the leading name.
        const labels = options.map((option) => option.label ?? '');
        expect(
            labels.some((label) => label.startsWith('Tesserafin Glass'))
        ).toBe(true);
        expect(
            labels.some((label) => label.startsWith('Tesserafin Glass Light'))
        ).toBe(true);
    });

    test('selecting Glass from the picker applies the frosted theme', async ({
        page
    }) => {
        await signIn(page);
        await gotoDisplayPreferences(page);

        // Glass's tokens are lazy, so Classic's `0` here is also the discriminator: whatever the
        // page shows after the selection cannot have been present beforehand.
        await expectBlurToken(page, /^0(px)?$/);

        await chooseTheme(page, 'official.glass');
        await save(page);

        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            'official.glass',
            { timeout: 20_000 }
        );
        // The chunk really arrived and its rules won the cascade.
        await expectBlurToken(page, /^16px$/);
    });

    test('restores the selected theme after a reload', async ({ page }) => {
        await signIn(page);
        await gotoDisplayPreferences(page);

        await chooseTheme(page, 'official.glass');
        await save(page);
        await expectBlurToken(page, /^16px$/);

        // A fresh boot must resolve the account theme without a local override.
        await page.goto('/#/home');
        await page.reload();
        await page.waitForLoadState('networkidle');

        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            'official.glass',
            { timeout: 20_000 }
        );
        await expectBlurToken(page, /^16px$/);

        const persisted = await page.evaluate(
            (key) => window.localStorage.getItem(key),
            `${userId}-appTheme`
        );
        expect(persisted).toBeFalsy();
    });

    test('selecting Glass Light applies the light tier of the same stylesheet', async ({
        page
    }) => {
        await signIn(page);
        await gotoDisplayPreferences(page);

        await chooseTheme(page, 'official.glass.light');
        await save(page);

        // The `tokenThemeId` indirection, observed in the running app: the *entry* is
        // `official.glass.light`, the stylesheet it selects is `official.glass`'s, and the mode
        // attribute is what picks the light color tier out of it.
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            'official.glass',
            { timeout: 20_000 }
        );
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-mode',
            'light',
            { timeout: 20_000 }
        );

        // Still frosted: blur is not per-mode.
        await expectBlurToken(page, /^16px$/);

        // Resolved *through* the browser rather than read as a raw custom-property string. A
        // custom property comes back exactly as authored, and the production CSS pipeline minifies
        // `rgba(255, 255, 255, 0.55)` to `#ffffff8c` — the same color in a different notation, so a
        // textual comparison against the source would fail on a correct build. Assigning it to a
        // real `background-color` makes Chromium normalize it, which is also the form that actually
        // gets painted.
        const surface = await page.evaluate(() => {
            const probe = document.createElement('div');
            probe.style.backgroundColor = 'var(--rf-color-surface)';
            document.body.appendChild(probe);
            const resolved = getComputedStyle(probe).backgroundColor;
            probe.remove();
            return resolved;
        });
        // Translucent white: still frosted, and demonstrably the light tier rather than the dark
        // one (which would resolve to rgba(22, 27, 38, 0.55)).
        expect(surface).toBe('rgba(255, 255, 255, 0.55)');
    });
});
