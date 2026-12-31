import type { Frame, Page } from '@playwright/test';

import { openItem } from '../../details/support/item';
import { BOOK, itemAnswers } from '../../support/items';
import { type Question, reply } from '../../support/server';
import { type Serve, expect } from '../../support/test';

const TICKS = 10_000_000;

interface Shelf {
    /** The name of the file, in `fixtures/`. */
    file: string;
    /** Where the book was left, from 0 to 1. */
    leftAt?: number;
    /** What the server calls it, if not that. */
    path?: string;
}

/** Opens the page of a book, and returns where the reader said it was, each time. */
export async function serveBook(
    page: Page,
    serve: Serve,
    { file, leftAt = 0, path = `/books/${file}` }: Shelf
) {
    const book = {
        ...BOOK,
        Path: path,
        UserData: {
            ...(BOOK.UserData as object),
            PlaybackPositionTicks: leftAt * TICKS
        }
    };
    const places: number[] = [];
    const note = ({ body }: Question) => {
        places.push(body.PositionTicks / TICKS);
        return reply(204);
    };
    await serve({
        answers: [
            itemAnswers([book]),
            {
                'POST /Playback/Capabilities': () => ({
                    CapabilityId: 'capability-1',
                    Value: 'book-capability',
                    IssuedAt: new Date().toISOString(),
                    ExpiresAt: new Date(Date.now() + 900_000).toISOString(),
                    Scopes: ['Download']
                }),
                'POST /Sessions/Playing/Progress': note,
                'POST /Sessions/Playing/Stopped': note
            }
        ]
    });
    await page.route('**/Items/*/Download?*', (route) =>
        route.continue({
            url: new URL(`/__fixtures__/${file}`, route.request().url()).href
        })
    );
    await openItem(page, BOOK.Id);
    return places;
}

export const reader = (page: Page) => page.locator('.rf-book');
export const command = (page: Page, name: string) =>
    reader(page).getByRole('button', { name, exact: true });
export const line = (page: Page) =>
    reader(page).getByRole('slider', { name: 'Place in the book' });
export const chapter = (page: Page) =>
    reader(page).locator('.rf-book__names p');

/** The documents of the pages on the screen. They are behind closed doors, so by their address. */
export const sheets = (page: Page): Frame[] =>
    page.frames().filter((frame) => frame.url().startsWith('blob:'));

/** What the pages on the screen are called, for a book made of pictures. */
export const shownPages = (page: Page) =>
    page
        .locator('.rf-sheets__page')
        .evaluateAll((pages) =>
            pages.map((one) => one.getAttribute('aria-label'))
        );

/** What is written in the part of the text that is on the screen. */
export async function visibleText(page: Page) {
    const texts = await Promise.all(
        sheets(page).map((frame) =>
            frame
                .evaluate(() => {
                    const place = window.frameElement?.getBoundingClientRect();
                    const root = window.frameElement?.getRootNode();
                    if (!place || !root) return '';
                    // Of the window above: no `instanceof` holds here.
                    const box = (
                        root as ShadowRoot
                    ).host.getBoundingClientRect();
                    const walker = document.createTreeWalker(
                        document.body,
                        NodeFilter.SHOW_TEXT
                    );
                    const range = document.createRange();
                    let seen = '';
                    while (walker.nextNode()) {
                        range.selectNodeContents(walker.currentNode);
                        const isSeen = [...range.getClientRects()].some(
                            ({ left, right, width }) =>
                                width > 0 &&
                                left + place.left < box.right &&
                                right + place.left > box.left
                        );
                        if (isSeen) seen += walker.currentNode.nodeValue;
                    }
                    return seen;
                })
                // Its page went as it was read.
                .catch(() => '')
        )
    );
    return texts.join(' ');
}

/** Opens the book from its page. */
export const open = (page: Page) =>
    page
        .locator('.rf-item-details [data-detail-action="btnPlay"]')
        .first()
        .click();

/** Opens the book from its page, and waits for its first page. */
export async function read(page: Page) {
    await open(page);
    await expect(line(page)).toBeEnabled({ timeout: 30_000 });
}
