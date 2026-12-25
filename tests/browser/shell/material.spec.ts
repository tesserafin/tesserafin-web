/**
 * A theme changes the material of a surface, not only its tint: background, blur, radius, shadow and
 * edge, read as computed style on the surfaces of the first run, the bar, the preferences and the
 * media cards.
 */
import type { Page } from '@playwright/test';

import { longLibrary } from '../support/library';
import { packAnswers } from '../support/packs';
import { VIEWER } from '../support/server';
import { expect, test } from '../support/test';
import { THEMES, waitForResolvedTheme } from '../support/theme';
import { MOVIES } from '../support/views';
import { PACKS_PAGE } from '../wizard/support/steps';

const PREFERENCES = `/#/mypreferencesdisplay?userId=${VIEWER.id}`;

const SURFACES: {
    name: string;
    route: string;
    surface: string;
    /** What has to differ between the two themes, beyond the colours. */
    differs: string[];
    /** Before the first run is over. */
    ready?: false;
    prepare?: (page: Page) => Promise<void>;
}[] = [
    {
        name: 'the card of the first-run steps',
        route: '/#/wizard/packs',
        surface: `${PACKS_PAGE} .wizardContent`,
        differs: ['backdropFilter', 'outlineStyle'],
        ready: false
    },
    {
        name: 'a section of the Display preferences',
        route: PREFERENCES,
        surface: '#displayPreferencesPage [data-rf-slot="surface"]',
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
        surface:
            '[data-rf-slot="home-composition"] [data-rf-slot="media-card"]',
        differs: ['boxShadow']
    },
    {
        name: 'a card of a library',
        route: `/#/library/${MOVIES.Id}`,
        surface:
            '[data-rf-slot="library-composition"] [data-rf-slot="media-card"]',
        differs: ['boxShadow', 'outlineStyle']
    }
];

for (const surface of SURFACES) {
    test(`Classic and Glass give ${surface.name} two materials`, async ({
        page,
        serve
    }) => {
        const materials: Record<string, string>[] = [];
        for (const theme of THEMES) {
            await serve({
                theme,
                ready: surface.ready,
                answers: [
                    ...longLibrary().answers,
                    packAnswers({ packs: [], memberships: {} })
                ]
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

test('a plain rule wins over Material, and Material over a bare element', async ({
    page,
    serve
}) => {
    await serve({ answers: [packAnswers({ packs: [], memberships: {} })] });
    await page.goto(PREFERENCES);
    const help = page
        .locator('#displayPreferencesPage p[class*="Mui"]')
        .first();
    await expect(help).toBeVisible({ timeout: 45_000 });
    const margin = await help.evaluate(
        (node) => getComputedStyle(node).marginTop
    );
    // First in the page and as weak as a rule can be: neither its place nor its weight explains it.
    await page.evaluate(() =>
        document.head.insertAdjacentHTML(
            'afterbegin',
            '<style>p { letter-spacing: 3px } @layer base { p { margin: 9px } }</style>'
        )
    );
    await expect(help).toHaveCSS('letter-spacing', '3px');
    // The margin Material gives it, not that of a bare paragraph.
    expect(margin).not.toBe('9px');
    await expect(help).toHaveCSS('margin-top', margin);
});
