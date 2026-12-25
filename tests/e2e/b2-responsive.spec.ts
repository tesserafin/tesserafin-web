import { expect, test } from '../support/test';
import {
    type FormFactor,
    MOVIE_TITLE,
    type ThemeName,
    VIEWPORTS,
    adminUserId,
    applyFormFactor,
    expectTvLayout,
    measureLayoutStable,
    openLibrary,
    navSearch,
    searchResultCard,
    signIn,
    useTheme
} from './support/b2';

/**
 * Every primary page is usable at the three form factors, in both themes: the page does not scroll
 * sideways, no control is out of reach, no dialog is cut. All of it is measured in the live document.
 *
 * The screenshots are for people to look at: no test compares them.
 */

const FORM_FACTORS: FormFactor[] = ['desktop', 'mobile', 'tv'];
const THEME_NAMES: ThemeName[] = ['classic', 'glass'];

test.describe('primary pages at every form factor', () => {
    for (const factor of FORM_FACTORS) {
        for (const theme of THEME_NAMES) {
            test(`${theme} at ${factor} (${VIEWPORTS[factor].width}x${VIEWPORTS[factor].height}): home, library and detail lay out without overflow, unreachable controls or clipped dialogs`, async ({
                page
            }, testInfo) => {
                const userId = await adminUserId();
                await applyFormFactor(page, factor);
                await signIn(page);
                await useTheme(page, userId, theme);
                await applyFormFactor(page, factor);

                const record = async (label: string) => {
                    // Re-checked at every step, not once at the start: the TV layout is what the
                    // whole `tv` column claims, and losing it mid-run would turn the rest of this
                    // test into an unlabelled desktop run.
                    if (factor === 'tv') await expectTvLayout(page);
                    const report = await measureLayoutStable(page);
                    testInfo.annotations.push({
                        type: `layout:${theme}:${factor}:${label}`,
                        description: JSON.stringify(report)
                    });
                    expect(
                        report.horizontalOverflowPx,
                        `${label} at ${factor} in ${theme} must not scroll horizontally`
                    ).toBeLessThanOrEqual(1);
                    expect(
                        report.offscreenControls,
                        `${label} at ${factor} in ${theme} must not leave an interactive control outside the viewport with no way to scroll to it`
                    ).toEqual([]);
                    expect(
                        report.clippedDialogs,
                        `${label} at ${factor} in ${theme} must not clip a dialog`
                    ).toEqual([]);
                };

                // 1. HOME.
                await record('home');

                // 2. THE NAVIGATION ITSELF, and on a phone the menu behind its dock.
                if (factor === 'mobile') {
                    await page.locator('[data-rf-nav="dock"] > button').click();
                    await expect(
                        page.locator('[data-rf-nav="menu"] a').first()
                    ).toBeVisible({ timeout: 15_000 });
                    await record('menu-open');
                    await page.keyboard.press('Escape');
                    await expect(
                        page.locator('[data-rf-nav="menu"]')
                    ).toBeHidden();
                } else {
                    await record('navigation');
                }

                // 3. LIBRARY, from that navigation.
                await openLibrary(page);
                await record('library');

                // 4. SEARCH, and then the item DETAIL page reached from it — the deepest
                //    primary flow, and the one with the most content to overflow.
                const searchControl = navSearch(page);
                await expect(searchControl).toBeVisible({ timeout: 25_000 });
                await searchControl.click();
                await page.waitForURL('**/#/search**', { timeout: 15_000 });
                const field = page
                    .locator('.rf-search__field input:visible')
                    .first();
                await expect(field).toBeVisible({ timeout: 15_000 });
                await field.fill(MOVIE_TITLE);
                const card = searchResultCard(page);
                await expect(
                    card,
                    'the seeded movie must be findable at every form factor'
                ).toBeVisible({ timeout: 25_000 });
                await record('search');

                // Keyboard activation, for the reason search.spec.ts documents: the card's
                // hover overlay intercepts pointer events and its Resume button would start
                // playback instead of opening the item.
                await card.focus();
                await card.press('Enter');
                await page.waitForURL('**/#/details?id=**', {
                    timeout: 25_000
                });
                await expect(
                    page.getByRole('heading', { level: 1 })
                ).toBeVisible({ timeout: 25_000 });
                await record('detail');
            });
        }
    }
});
