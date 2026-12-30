/** The page of an item in the two official themes, which put the same sections in another order. */
import type { Page } from '@playwright/test';

import { expectAccessible } from '../support/axe';
import {
    ALBUM,
    EPISODE,
    MOVIE,
    PERSON,
    SEASON,
    SERIES,
    itemAnswers
} from '../support/items';
import { expect, test } from '../support/test';
import {
    CLASSIC,
    FROSTED,
    THEMES,
    waitForResolvedTheme
} from '../support/theme';
import { PAGE, openItem } from './support/item';

const SUBJECTS = [MOVIE, SERIES, SEASON, EPISODE, ALBUM, PERSON];
const WINDOWS = {
    desktop: { width: 1440, height: 1000 },
    mobile: { width: 390, height: 844 }
};

/** The controls of a movie, in the order of the keyboard. */
const CONTROLS = [
    'btnPlay',
    'btnPlaystate',
    'btnUserRating',
    'btnWatchlist',
    'btnMoreCommands',
    'selectSource',
    'selectAudio',
    'selectSubtitles'
];

const attributes = (page: Page, name: string) =>
    page.$$eval(
        `${PAGE} [${name}]`,
        (nodes, attribute) => nodes.map((node) => node.getAttribute(attribute)),
        name
    );

for (const theme of THEMES) {
    for (const layout of ['desktop', 'mobile'] as const)
        test(`every kind of item fits and is accessible on ${layout}, in ${theme}`, async ({
            page,
            serve
        }) => {
            await page.setViewportSize(WINDOWS[layout]);
            await serve({ theme, layout, answers: [itemAnswers()] });
            const check = async (name: string) => {
                await waitForResolvedTheme(page, theme);
                const overflow = await page.evaluate(() => {
                    const { scrollWidth, clientWidth } =
                        document.documentElement;
                    return scrollWidth - clientWidth;
                });
                expect(overflow, name).toBeLessThanOrEqual(1);
                await expectAccessible(page, { within: PAGE });
            };
            for (const { Id, Name } of SUBJECTS) {
                await openItem(page, Id);
                await check(Name);
            }
            await openItem(page, 'seriestimer-1', 'seriesTimerId');
            await check('a series timer');
        });

    test(`Tab reaches every control of a movie on a television, in ${theme}`, async ({
        page,
        serve
    }) => {
        await page.setViewportSize({ width: 1920, height: 1080 });
        await serve({ theme, answers: [itemAnswers()] });
        await openItem(page, MOVIE.Id);
        await waitForResolvedTheme(page, theme);

        const reached: string[] = [];
        for (
            let stop = 0;
            stop < 60 && reached.length < CONTROLS.length;
            stop += 1
        ) {
            await page.keyboard.press('Tab');
            const control = await page.evaluate(() => {
                const active = document.activeElement;
                const { dataset } =
                    active?.closest<HTMLElement>(
                        '[data-detail-action], [data-detail-select]'
                    ) ?? {};
                return dataset?.detailAction ?? dataset?.detailSelect;
            });
            if (control) reached.push(control);
        }
        expect(reached).toEqual(CONTROLS);
    });
}

test('the two themes show the same sections in another order', async ({
    page,
    serve
}) => {
    const read = async (theme: string) => {
        await serve({ theme, answers: [itemAnswers()] });
        // A navigation that changes only the hash would not start the application again.
        await page.goto('about:blank');
        await openItem(page, MOVIE.Id);
        await waitForResolvedTheme(page, theme);
        return {
            sections: await attributes(page, 'data-detail-section'),
            backdrops: await page.locator('[data-detail-backdrop]').count(),
            surface: await page.evaluate(() =>
                getComputedStyle(document.documentElement)
                    .getPropertyValue('--rf-color-surface')
                    .trim()
            )
        };
    };
    const classic = await read(CLASSIC);
    const glass = await read(FROSTED);

    expect(classic.sections).toEqual([
        'nameContainer',
        'itemMiscInfo-primary',
        'mainDetailButtons',
        'trackSelections',
        'tagline',
        'overview',
        'itemTags',
        'itemDetailsGroup',
        'sagaSection',
        'castCollapsible'
    ]);
    expect(glass.sections).not.toEqual(classic.sections);
    expect([...glass.sections].sort()).toEqual([...classic.sections].sort());
    expect(glass.surface).not.toBe(classic.surface);
    // Only Classic draws the backdrop of the item.
    expect([classic.backdrops, glass.backdrops]).toEqual([1, 0]);
});
