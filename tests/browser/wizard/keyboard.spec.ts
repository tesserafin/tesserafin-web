/** The pack step without a pointer. */
import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import {
    CHOSEN,
    PACKS_PAGE,
    createUser,
    openPacksStep,
    selectPack,
    serveFirstRun,
    submitPacks
} from './support/steps';

/** Presses Tab until this control has the focus. */
async function tabTo(page: Page, selector: string): Promise<void> {
    const seen: string[] = [];
    for (let stop = 0; stop < 60; stop += 1) {
        await page.keyboard.press('Tab');
        const [there, marker] = await page.evaluate((wanted) => {
            const active = document.activeElement;
            return [
                !!active?.matches(wanted),
                active?.id || active?.className || active?.tagName || ''
            ] as const;
        }, selector);
        if (there) return;
        seen.push(marker);
    }
    throw new Error(`never reached ${selector}: ${seen.join(' → ')}`);
}

test('the packs can be chosen, renamed and submitted by keyboard alone', async ({
    page,
    serve
}) => {
    const { server, names } = await serveFirstRun(serve);
    await createUser(page);
    await openPacksStep(page);
    await page.locator(PACKS_PAGE).focus();

    await tabTo(page, '#suggestedPack5Selected');
    await page.keyboard.press('Space');
    await expect(page.locator('#suggestedPack5Selected')).toBeChecked();

    // The name of the same row is the very next stop.
    await page.keyboard.press('Tab');
    await expect(page.locator('#suggestedPack5Name')).toBeFocused();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Weeknight sport');

    // In a radio group Tab stops at the chosen one, and an arrow chooses the other.
    await tabTo(page, '#radioMediaFamilyFirst');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#radioContentPackFirst')).toBeChecked();
    await expect(page.locator('#radioMediaFamilyFirst')).not.toBeChecked();

    await tabTo(page, `${PACKS_PAGE} button[type="submit"]`);
    await page.keyboard.press('Enter');
    await page.waitForURL(/#\/wizard\/remoteaccess/, { timeout: 30_000 });
    expect(names().sort()).toEqual([...CHOSEN, 'Weeknight sport'].sort());
    expect(
        server.asked('POST /Users/Configuration').at(-1)?.body
    ).toMatchObject({ ContentPackBrowsingPreference: 'ContentPackFirst' });
});

test('a failure takes the focus to its message', async ({ page, serve }) => {
    const { server } = await serveFirstRun(serve);
    server.refuse('POST /ContentPacks', 500);
    await createUser(page);
    await openPacksStep(page);
    await selectPack(page, 'Music');
    await submitPacks(page);
    await expect(page.locator(`${PACKS_PAGE} .wizardError`)).toBeFocused();
});
