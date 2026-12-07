/**
 * A remote in the main shell (#129).
 *
 * Since #129 a television boots `apps/modern`, not `apps/legacy`. The legacy view manager used to
 * put focus in each view and the legacy layout's nav drawer was reachable from the directional pad;
 * this spec makes the same promises executable against the main shell, with only the keys a remote
 * sends: arrows, Enter (OK) and Escape (the TV layout's Back).
 *
 * `keyboardNavigation` drops arrow keys outside TV layout, so the spec first asserts the
 * application agrees it is in TV layout; otherwise every key below would be pressed into nothing.
 */
import type { Page } from '@playwright/test';

import {
    expectLayout,
    MODERN_TV,
    openHome,
    signedIn
} from './support/layoutMatrix';
import { expect, test } from './support/harness';

interface Focus {
    inMain: boolean;
    tag: string;
    href: string | null;
    text: string;
}

const focus = (page: Page): Promise<Focus> =>
    page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return {
            inMain: !!el?.closest('main'),
            tag: el?.tagName ?? '',
            href: el?.getAttribute('href') ?? null,
            text: (el?.textContent ?? '').trim()
        };
    });

async function press(page: Page, key: string) {
    const before = await focus(page);
    await page.keyboard.press(key);
    await expect
        .poll(() => focus(page), { message: `${key} did not move focus` })
        .not.toEqual(before);
    return focus(page);
}

test.beforeEach(async ({ page, baseURL }) => {
    await signedIn(page, baseURL!, MODERN_TV, {});
    await openHome(page, MODERN_TV);
    await expectLayout(page, MODERN_TV);
    await page.waitForSelector('main a[href="#/library/view-movies"]');
});

test('the main shell is what a television boots', async ({ page }) => {
    // The modern app bar, not the legacy skin header and its nav drawer.
    await expect(page.locator('header.MuiAppBar-root')).toBeVisible();
    await expect(page.locator('.skinHeader')).toBeHidden();
});

test('focus starts inside the page, with no key pressed', async ({ page }) => {
    await expect.poll(async () => (await focus(page)).inMain).toBe(true);
});

test('arrows move through the page and up into the navigation', async ({
    page
}) => {
    await expect.poll(async () => (await focus(page)).inMain).toBe(true);

    expect((await press(page, 'ArrowDown')).href).toBe('#/library/view-movies');
    expect((await press(page, 'ArrowRight')).text).toBe('Music');
    expect((await press(page, 'ArrowLeft')).text).toBe('Movies');

    // Up out of the page, through the tabs, to the app bar...
    await press(page, 'ArrowUp');
    const bar = await press(page, 'ArrowUp');
    expect(bar.inMain).toBe(false);

    // ...and across into the navigation column. A closed menu kept mounted with
    // `visibility: hidden` must not swallow the move (it used to strand the remote here).
    const nav = await press(page, 'ArrowRight');
    expect(nav.inMain).toBe(false);
    expect(nav.href).toBe('#/home');
    expect((await press(page, 'ArrowDown')).href).toBe('#/home?tab=1');
});

test('OK opens a destination, focus follows into it, and Back returns', async ({
    page
}) => {
    await expect.poll(async () => (await focus(page)).inMain).toBe(true);
    await press(page, 'ArrowDown');
    expect((await press(page, 'ArrowRight')).text).toBe('Music');

    await page.keyboard.press('Enter');
    await page.waitForURL(/#\/music\?/);
    await expect.poll(async () => (await focus(page)).inMain).toBe(true);

    await page.keyboard.press('Escape');
    await page.waitForURL(/#\/home$/);
    await expect.poll(async () => (await focus(page)).inMain).toBe(true);
});
