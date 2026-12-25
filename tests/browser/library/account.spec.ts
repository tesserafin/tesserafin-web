/**
 * A real sign-out and a real sign-in: nothing of account A may reach account B. The server here tells
 * them apart by the token of the request, so this proves what the client keeps, not what a server refuses.
 */
import type { Page, Request } from '@playwright/test';

import { MOVIE, itemAnswers } from '../support/items';
import { quiet } from '../support/quiet';
import { type Answers, type User, list, reply } from '../support/server';
import { type Serve, expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

const SECRET = { ...MOVIES, Id: 'view-secret', Name: 'Secret' };
const CARD = '.rf-library-continuous a[data-rf-slot="media-card"]';
const A: User = { id: 'user-a', name: 'account-a' };
const B: User = { id: 'user-b', name: 'account-b' };
const A_TOTAL = 12_000;
const B_TOTAL = 30;
const OPENED = 5_207;

const aName = (index: number) => `A-only ${String(index).padStart(5, '0')}`;
const bName = (index: number) => `B-sees ${String(index).padStart(5, '0')}`;

/** What each account sees: A thousands of films and a second library, B thirty films. */
const perAccount: Answers = {
    'GET /UserViews': ({ user }) =>
        list(user === A ? [MOVIES, SECRET] : [MOVIES]),
    'GET /Items/:id': ({ user, params }) => {
        if (params.id === SECRET.Id && user !== A) return reply(404);
        const owner = /^(user-.)-\d+$/.exec(params.id)?.[1];
        if (!owner) return undefined;
        return owner === user?.id ? { ...MOVIE, Id: params.id } : reply(404);
    },
    'GET /Items': ({ user, query }) => {
        if (user !== A && query('parentId') === SECRET.Id) return reply(403);
        const [total, name] = user === A ? [A_TOTAL, aName] : [B_TOTAL, bName];
        const start = Number(query('startIndex') ?? 0);
        const count = Math.min(Number(query('limit') ?? 0), total - start);
        return list(
            Array.from({ length: Math.max(0, count) }, (_, i) => ({
                ...MOVIE,
                Id:
                    user === A && start + i === OPENED
                        ? MOVIE.Id
                        : `${user?.id}-${start + i}`,
                Name: name(start + i)
            })),
            total,
            start
        );
    }
};

const start = (serve: Serve, layout: 'grid' | 'shelf') =>
    serve({
        users: [A, B],
        presentation: {
            page: {
                library: { layout, cardAspect: 'poster', filters: 'inline' }
            }
        },
        answers: [perAccount, viewAnswers(MOVIES, SECRET), itemAnswers()]
    });

const persistedHolds = (page: Page, text: string) =>
    page.evaluate(
        (needle) =>
            new Promise<boolean>((done) => {
                const open = indexedDB.open('keyval-store');
                open.onerror = () => done(false);
                open.onsuccess = () => {
                    const db = open.result;
                    if (!db.objectStoreNames.contains('keyval')) {
                        db.close();
                        done(false);
                        return;
                    }
                    const read = db
                        .transaction('keyval')
                        .objectStore('keyval')
                        .get('tesserafin-query-cache');
                    read.onsuccess = () => {
                        db.close();
                        done(
                            JSON.stringify(read.result ?? '').includes(needle)
                        );
                    };
                    read.onerror = () => done(false);
                };
            }),
        text
    );

for (const layout of ['grid', 'shelf'] as const) {
    test(`${layout}: A goes deep and signs out with a request on the way, then B sees only B`, async ({
        page,
        serve
    }) => {
        const server = await start(serve, layout);
        await page.goto(`/#/library/${MOVIES.Id}`);
        await expect(page.locator(CARD).first()).toContainText(aName(0));

        const moveTo = (index: number) =>
            page.evaluate(
                ([target, total, shelf]) => {
                    const root = document.querySelector<HTMLElement>(
                        '.rf-library-continuous'
                    )!;
                    if (shelf) {
                        const scroller = root.querySelector<HTMLElement>(
                            '.rf-media-shelf__scroller'
                        )!;
                        scroller.scrollTo({
                            left: (target / total) * scroller.scrollWidth,
                            behavior: 'instant'
                        });
                        return;
                    }
                    const top =
                        root.getBoundingClientRect().top + window.scrollY;
                    window.scrollTo({
                        top: top + (target / total) * root.offsetHeight,
                        behavior: 'instant'
                    });
                },
                [index, A_TOTAL, layout === 'shelf'] as const
            );

        // Deep, into an item from the keyboard, and back: A's position exists and works.
        await moveTo(OPENED);
        const opened = page.locator(`${CARD}[href*="id=${MOVIE.Id}&"]`);
        await expect(opened).toHaveCount(1);
        await opened.focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await page.goBack();
        await expect(opened).toBeFocused();

        // A second opening leaves a remembered position behind, under A's history entry.
        await page.keyboard.press('Enter');
        await expect(page.locator('#itemDetailPage')).toBeVisible();
        await page.goBack();
        await expect(opened).toBeFocused();

        // A's next page is on the wire when A leaves.
        let release!: () => void;
        const released = new Promise<void>((done) => {
            release = done;
        });
        const held: Request[] = [];
        server.answer({
            'GET /Items': ({ user, query, request }) => {
                if (user !== A || Number(query('startIndex')) < 6_000)
                    return undefined;
                held.push(request);
                return released;
            }
        });
        await moveTo(5_990);
        await expect.poll(() => held.length).toBeGreaterThan(0);

        // Signed out from the library itself, through the toolbar's real menu.
        await page.getByRole('button', { name: /user menu/i }).click();
        await page.getByRole('menuitem', { name: 'Sign Out' }).click();

        const manual = page.locator('#txtManualName');
        await expect(page.locator('form.rf-login__form')).toBeVisible({
            timeout: 15_000
        });
        await manual.fill('account-b');
        await page.locator('#txtManualPassword').fill('b-password');
        await page.locator('form.rf-login__form button[type="submit"]').click();
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        JSON.parse(
                            localStorage.getItem('jellyfin_credentials') ?? '{}'
                        ).Servers?.[0]?.UserId
                )
            )
            .toBe(B.id);
        await expect(page.locator('form.rf-login__form')).toBeHidden();

        // B at the same address.
        await page.evaluate((id) => {
            window.location.hash = `#/library/${id}`;
        }, MOVIES.Id);
        await expect(page.locator(CARD).first()).toContainText(bName(0));
        release();
        // The page of A took its request with it: the late answer has nowhere to land.
        expect(await Promise.all(held.map((one) => one.response()))).toEqual(
            held.map(() => null)
        );
        await quiet(page);

        const everything = await page.locator('body').innerText();
        expect(everything).not.toContain('A-only');
        expect(
            await page
                .locator('.rf-library-continuous')
                .getAttribute('data-rf-total')
        ).toBe(String(B_TOTAL));
        // No restoration of A's position or focus.
        await expect(page.getByText('no longer here')).toHaveCount(0);
        expect(
            await page.evaluate(() =>
                document.activeElement?.closest('.rf-library-continuous')
            )
        ).toBeNull();
        expect(
            await page.evaluate(() => ({
                y: window.scrollY,
                x:
                    document.querySelector('.rf-media-shelf__scroller')
                        ?.scrollLeft ?? 0
            }))
        ).toEqual({ x: 0, y: 0 });

        // B's history includes A's entries: going back onto one must not restore A's anything.
        await page.goBack();
        await quiet(page);
        expect(await page.locator('body').innerText()).not.toContain('A-only');
        await page.goForward();
        await expect(page.locator(CARD).first()).toContainText(bName(0));

        // A library B has no right to.
        await page.evaluate((id) => {
            window.location.hash = `#/library/${id}`;
        }, SECRET.Id);
        await quiet(page);
        expect(await page.locator('body').innerText()).not.toContain('A-only');
        await expect(page.locator(CARD)).toHaveCount(0);

        // The persisted cache, which outlives the page, holds nothing of A either.
        await expect
            .poll(() => persistedHolds(page, bName(0)), {
                timeout: 15_000
            })
            .toBe(true);
        expect(await persistedHolds(page, 'A-only')).toBe(false);
    });
}
