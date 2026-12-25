/** The navigation of the application, and the place each user gives to the content packs in it. */
import type { Page } from '@playwright/test';

import { type ServerOptions, type User, VIEWER } from '../../support/server';
import { type Serve, expect, test } from '../../support/test';
import { MOVIES, MUSIC, viewAnswers } from '../../support/views';

/** Whatever the theme puts the navigation in. */
const link = (address = '') =>
    `[data-rf-slot="nav"] a[data-rf-slot="nav-item"]${address}`;

export const serveShell = (
    serve: Serve,
    { user = VIEWER, ...options }: ServerOptions & { user?: User } = {}
) =>
    serve({
        users: [structuredClone(user)],
        answers: [viewAnswers(MOVIES, MUSIC)],
        ...options
    });

/** Waits for a link the navigation has once it is complete. The menu of a phone stays closed. */
export const navigationReady = (page: Page) =>
    page.waitForSelector(link('[href="#/favorites"]'), {
        state: 'attached',
        timeout: 45_000
    });

export async function openHome(page: Page): Promise<void> {
    await page.goto('/#/home');
    await navigationReady(page);
}

/**
 * Where the navigation leads, in order. The links to the home page lead nowhere new. A phone has two,
 * the dock then its menu: the first one counts.
 */
export const destinations = (page: Page) =>
    page
        .locator('[data-rf-slot="nav"]')
        .first()
        .locator(
            'a[data-rf-slot="nav-item"]:not([href="#/"], [href="#/home"]) > [data-rf-slot="nav-name"]'
        )
        .allTextContents();

export const PACKS = 'Content packs';

/** Chooses an arrangement in the Display preferences, where `current` is chosen, and saves it. */
async function choose(page: Page, label: string, current: string) {
    await page.goto(`/#/mypreferencesdisplay?userId=${VIEWER.id}`);
    await expect(
        page.locator('input[name="contentPackBrowsingPreference"]')
    ).toHaveValue(current, { timeout: 45_000 });
    await page.click('#display-settings-browsing-arrangement-label + div');
    await page.getByRole('option', { name: label }).click();
    await page.click('#displayPreferencesPage button[type="submit"]');
}

export const testArrangement = (layout: 'desktop' | 'mobile' | 'tv') =>
    test(`the preference of a user puts the packs first, and back, on ${layout}`, async ({
        page,
        serve
    }) => {
        const configuration = {
            PlayDefaultAudioTrack: true,
            SubtitleMode: 'Smart',
            AudioLanguagePreference: 'fra'
        };
        const server = await serveShell(serve, {
            layout,
            user: { ...VIEWER, configuration }
        });
        const saved = () =>
            server.asked('POST /Users/Configuration').at(-1)?.body;
        await openHome(page);
        await expect(page.locator('html')).toHaveClass(
            new RegExp(`layout-${layout}`)
        );
        const before = await destinations(page);
        expect(before).toEqual(expect.arrayContaining(['Movies', 'Music']));
        expect(before[0]).not.toBe(PACKS);

        await choose(page, 'By content pack', 'MediaFamilyFirst');
        // The rest of the configuration goes back with it.
        await expect.poll(saved, { timeout: 30_000 }).toMatchObject({
            ...configuration,
            ContentPackBrowsingPreference: 'ContentPackFirst'
        });
        // It follows the user, not the device.
        expect(
            await page.evaluate(() =>
                JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
            )
        ).not.toContain('ContentPackFirst');

        await openHome(page);
        const others = (names: string[]) =>
            names.filter((name) => name !== PACKS);
        // The answer to the save changes them, not the way to this page.
        await expect
            .poll(() => destinations(page))
            .toEqual([PACKS, ...others(before)]);

        await choose(page, 'By media type', 'ContentPackFirst');
        await expect.poll(saved, { timeout: 30_000 }).toMatchObject({
            ContentPackBrowsingPreference: 'MediaFamilyFirst'
        });
        await openHome(page);
        await expect.poll(() => destinations(page)).toEqual(before);
    });
