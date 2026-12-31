/** The gallery of themes: each card is the person's own home page, and a choice is applied at once. */
import type { Page } from '@playwright/test';

import { expectAccessible } from '../support/axe';
import { MOVIE } from '../support/items';
import { list, reply } from '../support/server';
import { expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';
import { serveShell } from './support/navigation';

const WRITE = 'POST /DisplayPreferences/theme';

const card = (page: Page, name: string) =>
    page.locator('.rf-theme-card', { hasText: name });

const drawn = (page: Page) =>
    expect(page.locator('.rf-theme-frame[data-rf-ready]')).toHaveCount(5, {
        timeout: 45_000
    });

const shows = async (page: Page, theme: string, mode: string) => {
    const root = page.locator('html').first();
    await expect(root).toHaveAttribute('data-rf-theme', theme);
    await expect(root).toHaveAttribute('data-rf-mode', mode);
};

const resuming = {
    'GET /UserItems/Resume': list([
        { ...MOVIE, UserData: { PlayedPercentage: 40 } }
    ])
};

test('draws the home page of the person in every theme, apart from the page', async ({
    page,
    serve
}) => {
    await serveShell(serve, { answers: [resuming, viewAnswers(MOVIES)] });
    await page.goto('/#/appearance');
    await drawn(page);
    const frames = page.locator('.rf-theme-frame iframe');
    // The theme comes first, then what the home page shows.
    for (const frame of await frames.all())
        await expect(
            frame.contentFrame().locator('[data-rf-slot="home-hero"] h2')
        ).toBeAttached();
    const heroes = await frames.evaluateAll((frames) =>
        frames.map((frame) => {
            const inside = (frame as HTMLIFrameElement).contentDocument!;
            const hero = inside.querySelector('[data-rf-slot="home-hero"]')!;
            return {
                theme: inside.documentElement.dataset.rfTheme,
                font: getComputedStyle(hero.querySelector('h2')!).fontFamily,
                page: getComputedStyle(inside.body).backgroundColor
            };
        })
    );
    expect(heroes.map(({ theme }) => theme)).toEqual([
        'official.classic',
        'official.edition',
        'official.cinema',
        'official.vibrant',
        'official.glass'
    ]);
    expect(new Set(heroes.map(({ font }) => font)).size).toBeGreaterThan(3);
    await shows(page, 'official.classic', 'dark');
    await expectAccessible(page);
});

test('applies a choice at once, and gives it to the account', async ({
    page,
    serve
}) => {
    const server = await serveShell(serve);
    await page.goto('/#/appearance');
    await drawn(page);
    await card(page, 'Glass').click();
    await shows(page, 'official.glass', 'dark');
    await page.getByRole('radio', { name: 'Light', exact: true }).check();
    await shows(page, 'official.glass', 'light');
    await expect
        .poll(() => server.asked(WRITE).map(({ body }) => body))
        .toEqual([
            // In the first of its modes, until one is chosen.
            { CustomPrefs: { themeId: 'official.glass' } },
            { CustomPrefs: { themeId: 'official.glass', mode: 'light' } }
        ]);
    // This device alone from here on.
    await page.getByRole('switch', { name: 'Only on this device' }).check();
    await card(page, 'Vibrant').click();
    await shows(page, 'official.vibrant', 'light');
    expect(server.asked(WRITE)).toHaveLength(2);
});

test('follows the device from dark to light', async ({ page, serve }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await serveShell(serve);
    await page.goto('/#/appearance');
    await drawn(page);
    await page.getByRole('radio', { name: 'Same as the device' }).check();
    await shows(page, 'official.classic', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await shows(page, 'official.classic', 'light');
});

test('goes back to the theme of the account when a choice is not kept', async ({
    page,
    serve
}) => {
    await serveShell(serve, {
        answers: [
            { 'POST /DisplayPreferences/:id': reply(500) },
            viewAnswers(MOVIES)
        ]
    });
    await page.goto('/#/appearance');
    await drawn(page);
    await card(page, 'Cinéma').click();
    await expect(page.locator('[data-rf-slot="toast"]')).toBeVisible();
    await shows(page, 'official.classic', 'dark');
    await expect(card(page, 'Classic')).toHaveAttribute('aria-pressed', 'true');
});
