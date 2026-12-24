/**
 * A theme changes the material of a surface, not only its tint: background, blur, radius, shadow and
 * edge, read as computed style on the surfaces of the first run, the bar, the preferences and the
 * media cards.
 */
import type { Page } from '@playwright/test';

import {
    administrator,
    installFixtureApi,
    MOVIES_VIEW_ID,
    USER_A
} from '../support/setupApi';
import { expect, test } from '../../support/test';
import { DIST, PACKS_PAGE } from '../wizard/support/harness';
import { CLASSIC, FROSTED, waitForResolvedTheme } from '../support/theme';

const PREFERENCES = `/#/mypreferencesdisplay?userId=${USER_A}`;

const SURFACES: {
    name: string;
    route: string;
    surface: string;
    /** What has to differ between the two themes, beyond the colours. */
    differs: string[];
    wizardCompleted?: false;
    prepare?: (page: Page) => Promise<void>;
}[] = [
    {
        name: 'the card of the first-run steps',
        route: '/#/wizard/packs',
        surface: `${PACKS_PAGE} .wizardContent`,
        differs: ['backdropFilter', 'outlineStyle'],
        wizardCompleted: false
    },
    {
        name: 'the form of the Display preferences',
        route: PREFERENCES,
        surface: '#displayPreferencesPage form',
        differs: ['backdropFilter']
    },
    {
        name: 'the bar, once the page has scrolled',
        route: PREFERENCES,
        surface: '.MuiAppBar-root.MuiAppBar-colorDefault',
        differs: ['backdropFilter'],
        prepare: async (page) => {
            await page.waitForSelector('#displayPreferencesPage form');
            await page.evaluate(() => {
                document.scrollingElement!.scrollTop = 500;
            });
        }
    },
    {
        // Glass shows the libraries as circles: a shaped card has no edge of its own to draw.
        name: 'a card of the home page',
        route: '/#/home',
        surface: '[data-rf-slot="home-composition"] .rf-media-card',
        differs: ['boxShadow']
    },
    {
        name: 'a card of a library',
        route: `/#/library/${MOVIES_VIEW_ID}`,
        surface: '[data-rf-slot="library-composition"] .rf-media-card',
        differs: ['boxShadow', 'outlineStyle']
    }
];

for (const surface of SURFACES) {
    test(`Classic and Glass give ${surface.name} two materials`, async ({
        page,
        baseURL
    }) => {
        const materials: Record<string, string>[] = [];
        for (const theme of [CLASSIC, FROSTED]) {
            await installFixtureApi(page, baseURL as string, DIST, {
                signedIn: true,
                wizardCompleted: surface.wizardCompleted ?? true,
                users: [administrator()],
                currentUserId: USER_A,
                packs: [],
                theme,
                layout: 'desktop'
            });
            // A navigation that changes only the hash would not boot the application again.
            await page.goto('about:blank');
            await page.goto(surface.route);
            await waitForResolvedTheme(page, theme);
            await surface.prepare?.(page);
            const element = page.locator(surface.surface).first();
            await expect(element).toBeVisible({ timeout: 45_000 });
            materials.push(
                await element.evaluate((node) => {
                    const style = getComputedStyle(node);
                    return {
                        backdropFilter: style.backdropFilter,
                        borderRadius: style.borderRadius,
                        boxShadow: style.boxShadow,
                        outlineStyle: style.outlineStyle
                    };
                })
            );
        }
        const [classic, glass] = materials;
        for (const property of surface.differs) {
            expect(glass[property], property).not.toBe(classic[property]);
        }
    });
}
