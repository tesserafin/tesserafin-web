/**
 * The scroller of a shelf cuts what a card paints outside its box, its shadow and its focus ring, unless
 * it leaves them room. Computed styles would not show it, so this compares boxes, at both ends of a shelf
 * and at two widths. The room must neither move the cards nor widen the page.
 */
import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { THEMES, waitForResolvedTheme } from '../support/theme';
import { MOVIES, MUSIC, viewAnswers } from '../support/views';

const SHELF = '[data-rf-slot="home-composition"] .rf-media-shelf';

/** Presses Tab until the card has the focus: a click or a script would not draw the ring. */
async function tabTo(page: Page, card: Locator): Promise<void> {
    for (let stop = 0; stop < 120; stop += 1) {
        if (await card.evaluate((node) => node === document.activeElement))
            return;
        await page.keyboard.press('Tab');
    }
    throw new Error('Tab never reached the card');
}

/** The ring of the focused card, and the room left around what the card paints. */
const measure = (card: Locator) =>
    card.evaluate((node) => {
        const pixels = (value: string) => Number.parseFloat(value) || 0;
        const style = getComputedStyle(node);
        const ring =
            style.outlineStyle === 'none'
                ? 0
                : pixels(style.outlineWidth) + pixels(style.outlineOffset);
        // Horizontal and vertical offsets, blur, spread. Half of the blur is outside the shadow.
        const [, down = 0, blur = 0, spread = 0] = [
            ...style.boxShadow.matchAll(/(-?[\d.]+)px/g)
        ].map(([, length]) => Number(length));
        const shadow = blur / 2 + spread;

        const box = node.getBoundingClientRect();
        const scroller = node
            .closest('.rf-media-shelf__scroller')
            ?.getBoundingClientRect() as DOMRect;
        return {
            ring,
            room: {
                above: box.top - scroller.top - Math.max(ring, shadow - down),
                below:
                    scroller.bottom -
                    box.bottom -
                    Math.max(ring, shadow + down),
                before: box.left - ring - Math.max(0, scroller.left),
                after:
                    Math.min(window.innerWidth, scroller.right) -
                    box.right -
                    ring
            }
        };
    });

for (const theme of THEMES)
    for (const size of [
        { width: 1440, height: 900 },
        { width: 412, height: 839 }
    ])
        test(`the shelf cuts nothing of its cards, ${size.width} pixels wide, in ${theme}`, async ({
            page,
            serve
        }) => {
            await page.setViewportSize(size);
            await serve({ theme, answers: [viewAnswers(MOVIES, MUSIC)] });
            await page.goto('/#/home');
            const shelf = page.locator(SHELF).first();
            const cards = shelf.locator('[data-rf-slot="media-card"]');
            await expect(cards).toHaveCount(2, { timeout: 45_000 });
            await waitForResolvedTheme(page, theme);

            const expectRoom = async (card: Locator, end: 'start' | 'end') => {
                await tabTo(page, card);
                // The focus moves the shelf only until its card can be seen.
                await shelf
                    .locator('.rf-media-shelf__scroller')
                    .evaluate((scroller, to) => {
                        scroller.scrollTo({
                            left: to === 'end' ? scroller.scrollWidth : 0,
                            behavior: 'instant'
                        });
                    }, end);
                const { ring, room } = await measure(card);
                expect(ring).toBeGreaterThan(0);
                for (const [side, left] of Object.entries(room))
                    expect(left, side).toBeGreaterThanOrEqual(0);
            };
            await expectRoom(cards.first(), 'start');
            const distance = await shelf.evaluate((node) => {
                const header = node.firstElementChild as Element;
                const card = node.querySelector(
                    '[data-rf-slot="media-card"]'
                ) as Element;
                return (
                    card.getBoundingClientRect().top -
                    header.getBoundingClientRect().bottom -
                    Number.parseFloat(getComputedStyle(node).rowGap)
                );
            });
            expect(distance).toBeCloseTo(0, 1);

            await expectRoom(cards.last(), 'end');
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth)
            ).toBeLessThanOrEqual(size.width);
        });
