/** What is drawn before the thumb follows the value, whether a person moves it or the page sets it. */
import type { Locator } from '@playwright/test';

import { VIEWER } from '../support/server';
import { expect, test } from '../support/test';

const shown = (slider: Locator) =>
    slider.evaluate((element: HTMLInputElement) => ({
        value: (+element.value - +element.min) / (+element.max - +element.min),
        at: +element.style.getPropertyValue('--rf-slider-at')
    }));

test('a slider is filled up to its value', async ({ page, serve }) => {
    await serve({ answers: [{ 'GET /Localization/Cultures': () => [] }] });
    await page.goto(`/#/mypreferencessubtitles?userId=${VIEWER.id}`);

    const slider = page.locator('#sliderVerticalPosition');
    await expect(slider).toBeVisible({ timeout: 45_000 });
    const filled = async () => {
        const { value, at } = await shown(slider);
        return Math.abs(value - at) < 0.001 && value;
    };
    await expect.poll(filled).toBeGreaterThan(0);
    const before = await filled();

    await slider.press('ArrowRight');
    await expect.poll(filled).toBeGreaterThan(before as number);

    await slider.evaluate((element: HTMLInputElement) => {
        element.value = element.min;
    });
    await expect.poll(filled).toBe(0);
});
