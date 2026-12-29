/** Tab shows the same ring on every control, whatever the stylesheet of a theme says. */
import type { Page } from '@playwright/test';

import { longLibrary } from '../support/library';
import { VIEWER } from '../support/server';
import { expect, test } from '../support/test';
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
    ],
    [
        'the Playback preferences',
        `/#/mypreferencesplayback?userId=${VIEWER.id}`,
        '#playbackPreferencesPage form'
    ],
    [
        'the Subtitle preferences',
        `/#/mypreferencessubtitles?userId=${VIEWER.id}`,
        '#chkAlwaysBurnInSubtitleWhenTranscoding'
    ]
] as const;

/** The control reached by Tab, when neither it nor what frames it shows the ring. */
const unmarked = (page: Page) =>
    page.evaluate(() => {
        const control = document.activeElement;
        if (!control || control === document.body) return null;
        // A slider shows it on its thumb, which no script can read.
        if (control.matches('input[type="range"]')) return null;
        const root = getComputedStyle(document.documentElement);
        const probe = document.body.appendChild(document.createElement('i'));
        probe.style.color = root.getPropertyValue('--rf-color-focus');
        const color = getComputedStyle(probe).color;
        probe.remove();
        const ringed = [
            control,
            control.parentElement,
            control.closest('.rf-media-card, [data-rf-slot="field"]'),
            ...(control.parentElement?.children ?? [])
        ].some((node) => {
            if (!node) return false;
            const style = getComputedStyle(node);
            return (
                style.outlineStyle === 'solid' &&
                style.outlineWidth ===
                    root.getPropertyValue('--rf-focus-width') &&
                style.outlineColor === color &&
                Number(style.opacity) > 0
            );
        });
        return ringed ? null : control.outerHTML.slice(0, 160);
    });

for (const [name, address, content] of PAGES)
    test(`every control of ${name} shows the ring`, async ({ page, serve }) => {
        await serve({
            answers: [
                ...longLibrary().answers,
                { 'GET /Localization/Cultures': () => [] }
            ]
        });
        await page.goto(address);
        await expect(page.locator(content).first()).toBeVisible({
            timeout: 45_000
        });
        // What a theme could write at worst, and more: it has no right to `!important`.
        await page.addStyleTag({
            content:
                ':root body *, :root body *:focus-visible { outline: 0 !important; transition: none !important }'
        });
        const missing = new Set<string>();
        for (let stop = 0; stop < 40; stop += 1) {
            await page.keyboard.press('Tab');
            const control = await unmarked(page);
            if (control) missing.add(control);
        }
        expect([...missing]).toEqual([]);
    });
