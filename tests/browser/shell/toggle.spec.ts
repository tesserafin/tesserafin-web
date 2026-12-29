/** A box to tick is the same input in Material and in the older pages, and a theme makes a switch of it. */
import type { Locator } from '@playwright/test';

import { VIEWER } from '../support/server';
import { expect, test } from '../support/test';
import { CLASSIC, FROSTED } from '../support/theme';

const look = (box: Locator) =>
    box.evaluate((element) => {
        const style = getComputedStyle(element);
        const line = element.closest('label')!.getBoundingClientRect();
        const { left, right, width, height } = element.getBoundingClientRect();
        return {
            width: Math.round(width),
            height: Math.round(height),
            corners: style.borderRadius,
            edge: style.borderColor,
            fill: style.backgroundColor,
            atTheEnd: line.right - right < left - line.left
        };
    });

for (const [theme, isSwitch] of [
    [CLASSIC, false],
    [FROSTED, true]
] as const) {
    test(`${theme}: a setting is ${isSwitch ? 'a switch' : 'a box'}`, async ({
        page,
        serve
    }) => {
        await serve({
            theme,
            answers: [{ 'GET /Localization/Cultures': () => [] }]
        });

        await page.goto(`/#/mypreferencesdisplay?userId=${VIEWER.id}`);
        const material = page.getByRole('checkbox', { name: /custom CSS/i });
        await expect(material).toBeVisible({ timeout: 45_000 });
        const off = await look(material);
        expect(off.width > off.height).toBe(isSwitch);
        expect(off.atTheEnd).toBe(isSwitch);

        await material.focus();
        await page.keyboard.press('Space');
        await expect(material).toBeChecked();
        await expect
            .poll(async () => (await look(material)).fill)
            .not.toBe(off.fill);

        await page.goto(`/#/mypreferencessubtitles?userId=${VIEWER.id}`);
        const older = page.locator('#chkAlwaysBurnInSubtitleWhenTranscoding');
        await expect(older).toBeVisible();
        await expect.poll(() => look(older)).toEqual(off);
        await page.locator('label', { has: older }).click();
        await expect(older).toBeChecked();
    });
}
