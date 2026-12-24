/** The pack step on a phone with a touch screen: its fields can be read, and its controls tapped. */
import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import {
    PACKS_PAGE,
    addCustomPack,
    createUser,
    openPacksStep,
    renamePack,
    selectPack,
    serveFirstRun,
    submitPacks
} from './support/steps';

const FIELDS = `${PACKS_PAGE} .txtPackName, ${PACKS_PAGE} #txtCustomPackName`;
const LABELS = `${PACKS_PAGE} .wizardPackToggle, ${PACKS_PAGE} .checkboxContainer label`;
const BUTTONS = `${PACKS_PAGE} button`;
const SUBMIT = `${PACKS_PAGE} button[type="submit"]`;

/** Longer than a field on a phone. */
const LONG_NAME = 'Musique de la maison et podcasts du weekend';

/**
 * Every control can be tapped, and every field holds at least half of its row. The names the step
 * suggests are shown whole unless `narrow`; a name somebody typed may be longer than the screen.
 */
async function expectUsable(page: Page, where: string, narrow = false) {
    const faults = await page.evaluate(
        ({ fields, labels, buttons, suggested }) => {
            const found: string[] = [];
            const { clientWidth, scrollWidth } = document.documentElement;
            if (scrollWidth > clientWidth + 1)
                found.push('the page scrolls sideways');

            // The input of a checkbox is a pixel wide: its label is what a finger lands on.
            const controls = `${fields}, ${labels}, ${buttons}`;
            for (const control of document.querySelectorAll(controls)) {
                const { left, right, height } = control.getBoundingClientRect();
                const name = control.id || control.className;
                if (height > 0 && height < 24)
                    found.push(`${name} is ${height}px high`);
                if (left < -1 || right > clientWidth + 1)
                    found.push(`${name} leaves the screen`);
            }
            for (const field of document.querySelectorAll<HTMLInputElement>(
                fields
            )) {
                const row = field.closest(
                    '.wizardPackRow, .wizardCustomPackContainer'
                ) as HTMLElement;
                if (field.clientWidth < row.offsetWidth / 2)
                    found.push(`${field.id} holds less than half of its row`);
                if (
                    suggested &&
                    field.value === row.dataset.pack &&
                    field.scrollWidth > field.clientWidth + 1
                )
                    found.push(`${field.id} cuts ${field.value}`);
            }
            // A long label takes a second line instead of losing its end.
            for (const label of document.querySelectorAll(labels))
                if (label.scrollWidth > label.clientWidth + 1)
                    found.push(`${label.textContent?.trim()} is cut`);
            return found;
        },
        {
            fields: FIELDS,
            labels: LABELS,
            buttons: BUTTONS,
            suggested: !narrow
        }
    );
    expect(faults, where).toEqual([]);
}

test('the packs can be chosen and submitted by touch', async ({
    page,
    serve
}) => {
    const { server, names } = await serveFirstRun(serve, { layout: 'mobile' });
    await createUser(page);
    await openPacksStep(page);
    const submit = await page.locator(SUBMIT).boundingBox();
    expect(submit?.height).toBeGreaterThanOrEqual(44);

    await page.tap(
        `${PACKS_PAGE} .wizardPackRow[data-pack="Music"] .wizardPackToggle`
    );
    await expect(page.locator('#suggestedPack1Selected')).toBeChecked();
    await addCustomPack(page, 'Kids');
    await page.tap(
        `${PACKS_PAGE} .checkboxContainer:has(#radioContentPackFirst) label`
    );
    await expect(page.locator('#radioContentPackFirst')).toBeChecked();
    await submitPacks(page);
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });

    expect(names().sort()).toEqual(['Kids', 'Music']);
    expect(
        server.asked('POST /Users/Configuration').at(-1)?.body
    ).toMatchObject({ ContentPackBrowsingPreference: 'ContentPackFirst' });
});

test('every field keeps a usable width, whatever is chosen or typed', async ({
    page,
    serve
}) => {
    await serveFirstRun(serve, { layout: 'mobile' });
    await createUser(page);
    await openPacksStep(page);
    await expect(page.locator(FIELDS)).toHaveCount(10);
    await expectUsable(page, 'nothing chosen');

    await selectPack(page, 'Music');
    await selectPack(page, 'Movies and series');
    await expectUsable(page, 'two packs chosen');

    await renamePack(page, 'Music', LONG_NAME);
    await expectUsable(page, 'a pack with a long name');
    // The caret brings the end of a long name into view.
    const renamed = page.locator('#suggestedPack1Name');
    await renamed.press('End');
    await expect
        .poll(() =>
            renamed.evaluate(
                (field) =>
                    field.scrollWidth - field.clientWidth - field.scrollLeft
            )
        )
        .toBeLessThan(2);

    await addCustomPack(page, 'Documentaires scientifiques');
    await expectUsable(page, 'a pack of their own');
});

test('every control can be scrolled into view, on small screens too', async ({
    page,
    serve
}) => {
    await serveFirstRun(serve, { layout: 'mobile' });
    await createUser(page);
    await openPacksStep(page);

    for (const [where, width, height] of [
        ['a Pixel 7', 412, 839],
        ['with its keyboard open', 412, 420],
        ['a very small screen', 320, 640],
        // A zoom of 200% halves the page: a suggested name no longer fits on any line.
        ['a Pixel 7 at 200%', 206, 640]
    ] as const) {
        await page.setViewportSize({ width, height });
        await expectUsable(page, where, width < 320);
        for (const control of await page
            .locator(`${FIELDS}, ${SUBMIT}`)
            .all()) {
            await control.scrollIntoViewIfNeeded();
            await expect(control, where).toBeInViewport({ ratio: 0.98 });
        }
    }
});
