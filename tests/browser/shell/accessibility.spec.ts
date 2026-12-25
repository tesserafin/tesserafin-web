/** The pages everybody opens break no accessibility rule, in either official theme. */
import { expectAccessible } from '../support/axe';
import { longLibrary } from '../support/library';
import { VIEWER } from '../support/server';
import { test } from '../support/test';
import { THEMES, waitForResolvedTheme } from '../support/theme';
import { MOVIES } from '../support/views';

const PAGES = [
    [
        'the home page',
        '/#/home',
        '[data-rf-slot="home-composition"] [data-rf-slot="media-card"]'
    ],
    [
        'a library',
        `/#/library/${MOVIES.Id}`,
        '[data-rf-slot="library-composition"] [data-rf-slot="media-card"]'
    ],
    [
        'the Display preferences',
        `/#/mypreferencesdisplay?userId=${VIEWER.id}`,
        '#displayPreferencesPage form'
    ]
] as const;

for (const theme of THEMES)
    for (const [name, address, content] of PAGES)
        test(`${name} is accessible in ${theme}`, async ({ page, serve }) => {
            await serve({ theme, answers: longLibrary().answers });
            await page.goto(address);
            await page.waitForSelector(content, { timeout: 45_000 });
            await waitForResolvedTheme(page, theme);
            await expectAccessible(page);
        });
