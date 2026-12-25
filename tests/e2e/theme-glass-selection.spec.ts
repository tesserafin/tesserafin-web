import type { Page } from '@playwright/test';
import { signIn } from './support/b2';
import { expect, test } from '../support/test';
import { adminUserId, withApi } from './support/server';

/**
 * Picking Glass in the preferences, keeping it across a reload and going back to Classic. Everything is
 * read from the computed styles: `data-rf-theme` changes before the theme has painted anything.
 */

const GLASS_ID = 'official.glass';
const CLASSIC_ID = 'official.classic';

/**
 * The preferences route the modern display picker renders at (`asyncRoutes/user.ts`).
 *
 * The `userId` query parameter is REQUIRED, not decorative: `useDisplaySettings` reads it from the
 * URL and its loader effect early-returns without it, so the page renders its loading spinner
 * forever and no picker ever mounts. The in-app user menu always supplies it.
 */
const preferencesRoute = (userId: string) =>
    `/web/index.html#/mypreferencesdisplay?userId=${userId}`;

/**
 * The theme picker's own trigger. MUI sets `aria-labelledby` to *two* ids (the label and the
 * component), so this reads the stable per-field id MUI derives from the `name` prop instead.
 */
const THEME_SELECT = '#mui-component-select-theme';

/**
 * The form's submit control, located structurally rather than by its label: this server renders in
 * the browser's locale (the rig it was written against shows "Sauvegarder"), so matching on "Save"
 * would make the spec pass or fail on an unrelated language setting.
 */
const SAVE_BUTTON = 'main button[type="submit"]';

test.describe('theme: selecting Tesserafin Glass', () => {
    let userId = '';

    test.beforeAll(async () => {
        userId = await adminUserId();
    });

    /** Reads a resolved custom property off `<html>` — the browser's own computed value. */
    const readVar = (page: Page, name: string): Promise<string> =>
        page.evaluate(
            (property) =>
                getComputedStyle(document.documentElement)
                    .getPropertyValue(property)
                    .trim(),
            name
        );

    const expectVar = async (page: Page, name: string, expected: string) => {
        await expect
            .poll(() => readVar(page, name), { timeout: 20_000 })
            .toBe(expected);
    };

    /** The whole frosted contract in one read: the primitive and its derived companion. */
    const expectBlur = async (
        page: Page,
        blur: string,
        backdropFilter: string
    ) => {
        await expectVar(page, '--rf-blur-md', blur);
        await expectVar(page, '--rf-backdrop-filter-md', backdropFilter);
    };

    const gotoPreferences = async (page: Page) => {
        await page.goto(preferencesRoute(userId));
        await page.waitForLoadState('networkidle');
        await expect(page.locator(THEME_SELECT)).toBeVisible({
            timeout: 20_000
        });
    };

    /**
     * Establishes the precondition the "Classic is the default" claim is actually about: this user
     * has **no saved theme preference**. The test then asserts a state it set up itself, instead of
     * inheriting one from a fresh browser context or a freshly provisioned server — so it holds on
     * a rig already dirtied by its own previous runs, in any order.
     */
    const establishUnsetThemePreference = async (page: Page) => {
        await withApi(async ({ api }) => {
            const cleared = await api.post('/DisplayPreferences/theme', {
                params: { client: 'tesserafin' },
                data: { CustomPrefs: {} }
            });
            expect(cleared.ok()).toBeTruthy();
        });
        await page.evaluate(
            ([key]) => window.localStorage.removeItem(key),
            [`${userId}-appTheme`]
        );
        await page.reload();
        await page.waitForLoadState('networkidle');
    };

    /**
     * Selects a theme the way a user does: open the picker, click the option, submit the form.
     * Deliberately no `localStorage` writes — that the *product's* selection path reaches the
     * theme runtime is the claim under test.
     */
    const selectThemeFromUi = async (page: Page, themeId: string) => {
        await page.locator(THEME_SELECT).click();
        // By stable id, not display name: since G18b-2 the picker offers BOTH Glass modes and
        // "Tesserafin Glass" is a prefix of "Tesserafin Glass Light", so a name regex is ambiguous.
        await page.locator(`[role="option"][data-value="${themeId}"]`).click();
        // The last write of a save: the theme and the layout it applies are in place by then. When
        // the account already has this theme, nothing on screen tells that the save is done.
        const saved = page.waitForResponse(
            (response) =>
                response.request().method() === 'POST' &&
                /\/Users\/Configuration$/i.test(
                    new URL(response.url()).pathname
                )
        );
        await page.locator(SAVE_BUTTON).click();
        expect((await saved).ok()).toBeTruthy();
    };

    test('the picker offers Glass, badged, with Classic still the default', async ({
        page
    }) => {
        await signIn(page);
        await establishUnsetThemePreference(page);
        await gotoPreferences(page);

        // Given a boot with no saved preference — which this test just established — the resolved
        // theme is Classic. That is the "no auto-activation" guarantee, observed rather than
        // assumed, and it does not depend on how any earlier run left the rig.
        await expectBlur(page, '0', 'none');

        await page.locator(THEME_SELECT).click();

        const glassOption = page.locator(
            '[role="option"][data-value="official.glass"]'
        );
        await expect(glassOption).toBeVisible();
        // The badge is a real element, not a naming convention: assert the marker the component
        // sets, so a translated build still satisfies this.
        await expect(glassOption).toHaveAttribute(
            'data-rf-experimental',
            'true'
        );
        // A real, visible badge element — asserted structurally so the check does not depend on
        // the server's UI language.
        await expect(
            glassOption.locator('[data-rf-slot="badge"]')
        ).toBeVisible();
        await expect(
            glassOption.locator('[data-rf-slot="badge"]')
        ).not.toBeEmpty();

        // Classic is offered and is NOT badged.
        const classicOption = page.getByRole('option', {
            name: /Tesserafin Classic/
        });
        await expect(classicOption).toBeVisible();
        await expect(classicOption).not.toHaveAttribute(
            'data-rf-experimental',
            'true'
        );
        await expect(
            classicOption.locator('[data-rf-slot="badge"]')
        ).toHaveCount(0);

        await page.keyboard.press('Escape');
    });

    test('selecting Glass from the picker frosts the app, and a reload restores it', async ({
        page
    }) => {
        await signIn(page);
        // Start from a preference state this test set up, so the transition below is a real
        // Classic → Glass change and not a no-op inherited from an earlier run.
        await establishUnsetThemePreference(page);
        await gotoPreferences(page);
        await expectBlur(page, '0', 'none');

        await selectThemeFromUi(page, 'official.glass');

        // Selection alone must reach the runtime — no reload, no navigation.
        await expectBlur(page, '16px', 'blur(16px)');
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            GLASS_ID
        );

        // Persistence + restoration: a full boot, with only what the app itself stored.
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expectBlur(page, '16px', 'blur(16px)');

        // And on a different route, so this is the app's theme and not a page-local artifact.
        await page.goto('/#/home');
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expectBlur(page, '16px', 'blur(16px)');
    });

    test('switching back to Classic from the picker restores flat surfaces', async ({
        page
    }) => {
        await signIn(page);
        await gotoPreferences(page);
        await selectThemeFromUi(page, 'official.glass');
        await expectBlur(page, '16px', 'blur(16px)');

        await selectThemeFromUi(page, 'official.classic');

        await expectBlur(page, '0', 'none');
        await expect(page.locator('html')).toHaveAttribute(
            'data-rf-theme',
            CLASSIC_ID
        );

        await page.reload();
        await page.waitForLoadState('networkidle');
        await expectBlur(page, '0', 'none');
    });

    test('the picker is operable by keyboard and D-pad, and focus is visible', async ({
        page
    }) => {
        await signIn(page);
        await gotoPreferences(page);

        const select = page.locator(THEME_SELECT);

        // Focus the picker without a pointer, then open it with the keyboard.
        await select.focus();
        await expect(select).toBeFocused();
        await page.keyboard.press('Enter');

        const listbox = page.getByRole('listbox');
        await expect(listbox).toBeVisible();

        // D-pad navigation is arrow keys: walk to Glass and commit with Enter. MUI moves DOM focus
        // onto the active option, so the focused option is a real, assertable thing.
        const glassOption = page.locator(
            '[role="option"][data-value="official.glass"]'
        );
        for (let i = 0; i < 12; i++) {
            // eslint-disable-next-line no-await-in-loop
            if (
                await glassOption.evaluate(
                    (el) => el === document.activeElement
                )
            )
                break;
            // eslint-disable-next-line no-await-in-loop
            await page.keyboard.press('ArrowDown');
        }
        await expect(glassOption).toBeFocused();

        // Focus must be visible, not merely present — a D-pad user cannot see a caret.
        const outlineWidth = await glassOption.evaluate(
            (el) => getComputedStyle(el).outlineWidth
        );
        const backgroundColor = await glassOption.evaluate(
            (el) => getComputedStyle(el).backgroundColor
        );
        // MUI marks the focused option with a background rather than an outline; accept either,
        // but require that *something* distinguishes it from a fully transparent background.
        expect(
            outlineWidth !== '0px' || backgroundColor !== 'rgba(0, 0, 0, 0)'
        ).toBe(true);

        await page.keyboard.press('Enter');
        await expect(listbox).toBeHidden();

        await page.locator(SAVE_BUTTON).click();
        await expectBlur(page, '16px', 'blur(16px)');
    });

    test.afterEach(async ({ page }) => {
        // Courtesy cleanup for anything sharing this browser profile — NOT what makes these tests
        // order-independent. Correctness comes from the setup side: the tests that assert a
        // default explicitly establish "no saved preference" first, and every other test selects
        // the theme it asserts. A cleanup that fails (closed page, crashed test) therefore cannot
        // make a later run flake, which is exactly why it is not relied on.
        await page
            .evaluate(
                ([key]) => window.localStorage.removeItem(key),
                [`${userId}-appTheme`]
            )
            .catch(() => undefined);
    });
});
