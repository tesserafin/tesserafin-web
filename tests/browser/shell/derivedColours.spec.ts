/**
 * The colours worked out from a theme's own (`src/ui/tokens/derived.css`) stay readable in every
 * official theme, in both modes. The browser is the only one that can tell: they are relative colours.
 */
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '../support/test';

const THEMES = readdirSync(resolve(__dirname, '../../../src/themes/official'))
    .filter((file) => file.endsWith('.css'))
    .map((file) => file.slice(0, -'.css'.length));

/** Text, what lies under it from the top down, and the least contrast it may have. */
const PAIRS: [text: string, over: string[], least: number][] = [
    ['on-primary', ['primary-hover'], 4.5],
    ['on-error', ['error'], 4.5],
    ['on-warning', ['warning'], 4.5],
    ['on-success', ['success'], 4.5],
    ['on-info', ['info'], 4.5],
    ['text', ['field', 'surface-raised'], 4.5],
    ['text', ['field', 'background'], 4.5],
    ['osd-accent', ['osd-background'], 3],
    ['osd-error', ['osd-background'], 3]
];

test('the derived colours are readable in every theme', async ({
    page,
    serve
}) => {
    expect(THEMES.length).toBeGreaterThan(3);
    await serve({ theme: THEMES[0] });
    await page.goto('/');
    const weak = await page.evaluate(
        ([themes, pairs]) => {
            const root = document.documentElement;
            const context = document
                .createElement('canvas')
                .getContext('2d', { willReadFrequently: true })!;
            /** The colours one over the other, on black. */
            const paint = (names: string[]) => {
                context.fillStyle = '#000';
                context.fillRect(0, 0, 1, 1);
                for (const name of names) {
                    const probe = document.body.appendChild(
                        document.createElement('i')
                    );
                    probe.style.color = `var(--rf-color-${name})`;
                    context.fillStyle = getComputedStyle(probe).color;
                    probe.remove();
                    context.fillRect(0, 0, 1, 1);
                }
                const [r, g, b] = [
                    ...context.getImageData(0, 0, 1, 1).data
                ].map((value) => {
                    const part = value / 255;
                    return part <= 0.04045
                        ? part / 12.92
                        : ((part + 0.055) / 1.055) ** 2.4;
                });
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            };
            const failures: string[] = [];
            for (const theme of themes) {
                for (const mode of ['dark', 'light']) {
                    root.dataset.rfTheme = theme;
                    root.dataset.rfMode = mode;
                    for (const [text, over, least] of pairs) {
                        const [low, high] = [
                            paint([...over].reverse()),
                            paint([...over].reverse().concat(text))
                        ].sort((a, b) => a - b);
                        const ratio = (high + 0.05) / (low + 0.05);
                        if (ratio < least) {
                            failures.push(
                                `${theme} ${mode}: ${text} on ${over[0]} ${ratio.toFixed(2)}`
                            );
                        }
                    }
                }
            }
            return failures;
        },
        [THEMES, PAIRS] as const
    );
    expect(weak).toEqual([]);
});
