/**
 * What a person asked of their system, and the screen they are at, reach every official theme in both
 * modes, from CSS alone: nothing in the page listens for them.
 */
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';

const THEMES = readdirSync(resolve(__dirname, '../../../src/themes/official'))
    .filter((file) => file.endsWith('.css'))
    .map((file) => file.slice(0, -'.css'.length));

interface Look {
    durations: string[];
    filters: string[];
    /** How opaque each surface is. */
    surfaces: number[];
    text: string;
}

/** Each theme and mode, by name, as the page computes it. */
const looks = (page: Page): Promise<Record<string, Look>> =>
    page.evaluate((themes) => {
        const root = document.documentElement;
        const probe = document.body.appendChild(document.createElement('i'));
        const alpha = (name: string) => {
            probe.style.color = `var(--rf-color-${name})`;
            const parts = getComputedStyle(probe).color.match(/[\d.]+/g)!;
            return Number(parts[3] ?? 1);
        };
        const read = (group: string, keys: string[]) =>
            keys.map((key) =>
                getComputedStyle(root).getPropertyValue(`--rf-${group}-${key}`)
            );
        const all: Record<string, Look> = {};
        for (const theme of themes) {
            for (const mode of ['dark', 'light']) {
                root.dataset.rfTheme = theme;
                root.dataset.rfMode = mode;
                all[`${theme} ${mode}`] = {
                    durations: read('motion-duration', [
                        'fast',
                        'normal',
                        'slow'
                    ]),
                    filters: read('backdrop-filter', ['sm', 'md', 'lg']),
                    surfaces: [
                        'surface',
                        'surface-raised',
                        'surface-variant'
                    ].map(alpha),
                    text: read('typography-font-size', ['md'])[0]
                };
            }
        }
        probe.remove();
        return all;
    }, THEMES);

const GLASS = ['official.glass dark', 'official.glass light'];

test.beforeEach(async ({ page, serve }) => {
    expect(THEMES.length).toBeGreaterThan(3);
    await serve({ theme: THEMES[0] });
    await page.goto('/');
});

test('reduced motion stops every theme', async ({ page }) => {
    for (const [name, { durations }] of Object.entries(await looks(page)))
        expect(durations, name).not.toContain('0ms');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute(
        'data-rf-reduced-motion'
    );
    for (const [name, { durations }] of Object.entries(await looks(page)))
        expect(durations, name).toEqual(['0ms', '0ms', '0ms']);
});

test('reduced transparency leaves nothing to see through', async ({ page }) => {
    const before = await looks(page);
    // Otherwise there is nothing to prove.
    for (const name of GLASS) {
        expect(before[name].filters, name).toContain('blur(16px)');
        expect(Math.min(...before[name].surfaces), name).toBeLessThan(1);
    }
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
    });
    for (const [name, look] of Object.entries(await looks(page))) {
        expect(look.filters, name).toEqual(['none', 'none', 'none']);
        expect(look.surfaces, name).toEqual([1, 1, 1]);
    }
});

test('a theme may be larger on a television', async ({ page }) => {
    const before = await looks(page);
    await page.evaluate(() =>
        document.documentElement.classList.add('layout-tv')
    );
    const after = await looks(page);
    for (const name of GLASS) {
        expect(before[name].text, name).toBe('1rem');
        expect(after[name].text, name).toBe('1.125rem');
        expect(after[name].filters, name).toContain('blur(10px)');
    }
});
