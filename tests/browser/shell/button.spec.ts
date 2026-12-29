/** A button has the look its theme gives it, whatever draws it: Material, an older element, plain markup. */
import type { Locator } from '@playwright/test';

import { longLibrary } from '../support/library';
import { VIEWER } from '../support/server';
import { expect, test } from '../support/test';
import { THEMES } from '../support/theme';
import { MOVIES } from '../support/views';

const look = (button: Locator) =>
    button.evaluate((element) => {
        const style = getComputedStyle(element);
        return [
            'background-color',
            'border-radius',
            'color',
            'font-family',
            'font-weight',
            'min-height',
            'text-transform'
        ].map((name) => `${name}: ${style.getPropertyValue(name)}`);
    });

for (const theme of THEMES) {
    test(`${theme} has one main button and one shape for all`, async ({
        page,
        serve
    }) => {
        await serve({
            theme,
            answers: [
                ...longLibrary().answers,
                { 'GET /Localization/Cultures': () => [] }
            ]
        });

        await page.goto(`/#/mypreferencesdisplay?userId=${VIEWER.id}`);
        const material = page.locator(
            '#displayPreferencesPage button[type="submit"]'
        );
        await expect(material).toBeVisible({ timeout: 45_000 });
        await material.evaluate((element) => delete element.dataset.rfSize);
        const main = await look(material);

        await page.goto(`/#/mypreferencessubtitles?userId=${VIEWER.id}`);
        const older = page.locator('.emby-button.button-submit').first();
        await expect(older).toBeVisible();
        await expect.poll(() => look(older)).toEqual(main);

        await page.goto(`/#/library/${MOVIES.Id}`);
        const plain = page
            .locator(
                '[data-rf-slot="library-composition"] button[data-rf-button="second"]'
            )
            .first();
        await expect(plain).toBeVisible();
        expect((await look(plain))[1]).toBe(main[1]);
    });
}
