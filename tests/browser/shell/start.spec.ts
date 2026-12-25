/**
 * How the application starts: in the theme it had the last time, from the first image on, and under a
 * splash until its first page is complete.
 */
import type { Page } from '@playwright/test';

import { MOVIE } from '../support/items';
import { type Answers, list, reply } from '../support/server';
import { expect, test } from '../support/test';
import { waitForResolvedTheme } from '../support/theme';
import { MOVIES, MUSIC, viewAnswers } from '../support/views';
import { openHome, serveShell } from './support/navigation';

/** The page as the browser paints it before the application runs. */
async function openWithoutScripts(page: Page) {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('about:blank');
    await page.goto('/#/home');
    return page.evaluate(() => {
        const { backgroundColor, colorScheme } = getComputedStyle(
            document.documentElement
        );
        return { background: backgroundColor, scheme: colorScheme };
    });
}

test('a page opens in the last theme shown, before the application runs', async ({
    page,
    serve
}) => {
    await serveShell(serve, { theme: 'official.edition:light' });
    await openHome(page);
    await waitForResolvedTheme(page, 'official.edition');
    expect(await openWithoutScripts(page)).toEqual({
        background: 'rgb(244, 239, 228)',
        scheme: 'light'
    });
});

test('a first visit opens in the default theme', async ({ page, serve }) => {
    await serveShell(serve);
    expect(await openWithoutScripts(page)).toEqual({
        background: 'rgb(5, 14, 34)',
        scheme: 'dark'
    });
});

const SPLASH = '[data-rf-slot="splash"]';
const RESUME = 'GET /UserItems/Resume';

/** Notes what the page had when the splash began to leave. */
const noteExit = (page: Page) =>
    page.addInitScript(() => {
        const watch = new MutationObserver((changes) => {
            for (const { target } of changes) {
                const element = target as Element;
                if (!element.hasAttribute('data-rf-leaving')) continue;
                Object.assign(window, {
                    exit: {
                        text: document.getElementById('reactRoot')!.innerText,
                        fonts: document.fonts.status
                    }
                });
            }
        });
        watch.observe(document, {
            subtree: true,
            attributeFilter: ['data-rf-leaving']
        });
    });

const exit = async (page: Page) => {
    await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 20_000 });
    return page.evaluate(
        () =>
            (window as unknown as { exit: { text: string; fonts: string } })
                .exit
    );
};

/** Answers after a while with a film to continue. */
const late = (delay: number): Answers => ({
    [RESUME]: async () => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        return list([{ ...MOVIE, UserData: { PlayedPercentage: 40 } }]);
    }
});

test('the splash leaves when the first page is complete', async ({
    page,
    serve
}) => {
    await noteExit(page);
    // Its patience is short: on a busy computer it would be over before the page is complete.
    await page.addInitScript(() => {
        const now = performance.now.bind(performance);
        performance.now = () => now() / 20;
    });
    await serveShell(serve, {
        answers: [late(400), viewAnswers(MOVIES, MUSIC)]
    });
    await page.goto('/#/home');
    const { text, fonts } = await exit(page);
    expect(text).toContain(MOVIE.Name);
    expect(fonts).toBe('loaded');
});

test('the splash does not wait for a page that takes too long', async ({
    page,
    serve
}) => {
    await noteExit(page);
    await serveShell(serve, {
        answers: [late(6000), viewAnswers(MOVIES, MUSIC)]
    });
    await page.goto('/#/home');
    const { text } = await exit(page);
    expect(text).toContain('Movies');
    expect(text).not.toContain(MOVIE.Name);
});

test('the splash leaves for the sign-in page', async ({ page, serve }) => {
    await serve({ signedIn: false });
    await page.goto('/');
    await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
});

test('the splash leaves for the page of a server that does not answer', async ({
    page,
    serve
}) => {
    await serveShell(serve, {
        answers: [{ 'GET /System/Info/Public': reply(503) }]
    });
    await page.goto('/');
    await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 40_000 });
    await expect(page.locator('#connectionErrorPage')).toBeVisible();
});

test('the splash leaves whatever a theme makes of it', async ({
    page,
    serve
}) => {
    await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
            document.head.insertAdjacentHTML(
                'beforeend',
                `<style>@keyframes turn { to { rotate: 1turn } }
                [data-rf-slot="splash"][data-rf-leaving] { animation: turn 1s infinite }</style>`
            );
        });
    });
    await serveShell(serve);
    await openHome(page);
    await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 8000 });
});
