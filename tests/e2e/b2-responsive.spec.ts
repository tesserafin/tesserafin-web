import { expect, test } from './support/origin-inventory';
import {
    type FormFactor,
    MOVIE_TITLE,
    type ThemeName,
    VIEWPORTS,
    adminUserId,
    applyFormFactor,
    expectTvLayout,
    measureLayoutStable,
    navLibrary,
    navSearch,
    searchResultCard,
    signIn,
    useTheme
} from './support/b2';
import { capturePath } from './support/captures';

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
                    await page.screenshot({
                        path: capturePath(
                            'b2-captures',
                            `${theme}-${factor}-${label}.png`
                        ),
                        fullPage: false
                    });
                };

                // 1. HOME.
                await record('home');

                // 2. THE NAVIGATION ITSELF. At desktop and TV the sidebar is permanent; below
                //    MUI's `md` it is a temporary drawer that has to be OPENED, and a drawer that
                //    cannot be opened is the mobile failure this clause exists to catch.
                if (factor === 'mobile') {
                    const menuButton = page
                        .getByRole('button', {
                            name: /menu|open drawer|ouvrir/i
                        })
                        .first();
                    await expect(
                        menuButton,
                        'below the md breakpoint the shell must offer a control that opens the navigation drawer'
                    ).toBeVisible({ timeout: 25_000 });
                    await menuButton.click();
                    // The drawer's own content is the settled state to wait on.
                    await expect(
                        page
                            .getByRole('link', { name: /home|accueil/i })
                            .first()
                    ).toBeVisible({ timeout: 15_000 });
                    await record('drawer-open');
                } else {
                    await record('navigation');
                }

                // 3. LIBRARY, from that navigation: on a phone, the drawer that is still open.
                const libraryLink = navLibrary(page);
                await expect(
                    libraryLink,
                    'the navigation must offer the seeded library'
                ).toBeVisible({ timeout: 15_000 });
                await libraryLink.click();
                await page.waitForURL(/#\/library/, { timeout: 25_000 });
                await record('library');

                // 4. SEARCH, and then the item DETAIL page reached from it — the deepest
                //    primary flow, and the one with the most content to overflow.
                const searchControl = navSearch(page);
                await expect(searchControl).toBeVisible({ timeout: 25_000 });
                await searchControl.click();
                await page.waitForURL('**/#/search**', { timeout: 15_000 });
                const field = page
                    .locator('.searchFields input:visible')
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
