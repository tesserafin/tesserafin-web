/** The filters of a library: seen, removed and reset, in the page and in its address. */
import { list } from '../support/server';
import { expect, test } from '../support/test';
import { MOVIES, viewAnswers } from '../support/views';

const BASE = `/#/library/${MOVIES.Id}`;
const SUMMARY = '.rf-active-library-filters';
const CHIP = 'button[data-filter-key]';
const STATE = '[data-rf-slot="state-empty"]';
const params =
    'genre=Drama&year=2024&studio=s1,s2&favorite=1&letter=A&sort=DateCreated&order=Descending&density=compact&view=list';
const FILTERS = [
    'genres',
    'years',
    'studioIds',
    'isFavorite',
    'nameStartsWith',
    'nameLessThan'
];

for (const theme of ['official.classic', 'official.glass']) {
    for (const layout of ['desktop', 'mobile'] as const) {
        test(`${theme} ${layout}: inspect, remove and reset filters without losing display choices`, async ({
            page,
            serve
        }) => {
            const server = await serve({
                theme,
                layout,
                answers: [
                    {
                        // Nothing passes a filter, and one film is there without any.
                        'GET /Items': ({ query }) =>
                            list(
                                FILTERS.some((name) => query(name))
                                    ? []
                                    : [
                                          {
                                              Id: 'movie-1',
                                              Name: 'A movie',
                                              Type: 'Movie'
                                          }
                                      ]
                            ),
                        'GET /Items/Filters': {
                            Genres: ['Drama', 'Comedy'],
                            Years: [2024, 2026]
                        },
                        'GET /Studios': list([
                            { Id: 's1', Name: 'A24' },
                            { Id: 's2', Name: 'Studio Two' }
                        ])
                    },
                    viewAnswers(MOVIES)
                ]
            });
            const asked = (name: string) =>
                server.asked('GET /Items').at(-1)?.query(name);
            await page.goto(`${BASE}?${params}`);
            await expect(page.locator('html')).toHaveAttribute(
                'data-rf-theme',
                theme
            );
            await expect(page.locator(`${SUMMARY} ${CHIP}`)).toHaveCount(6);
            await expect(page.getByRole('dialog')).toHaveCount(0);
            await expect(page.locator(STATE)).toContainText(
                'No items match these filters.'
            );
            await expect(page.locator(SUMMARY)).toContainText('A24');
            // Keyboard activation of a real removable chip, with focus retained on its neighbour.
            const studio = page.locator(
                `${SUMMARY} button[data-filter-key="studio:s1"]`
            );
            await studio.focus();
            await page.keyboard.press('Enter');
            await expect(page.locator(`${SUMMARY} ${CHIP}`)).toHaveCount(5);
            await expect(
                page.locator(`${SUMMARY} button[data-filter-key="studio:s2"]`)
            ).toBeFocused();
            await expect
                .poll(() => new URL(page.url()).hash)
                .toContain('studio=s2');
            await expect.poll(() => asked('studioIds')).toBe('s2');
            // Reset through the empty-state action, not by manipulating the URL.
            await page
                .locator(STATE)
                .getByRole('button', { name: 'Reset filters', exact: true })
                .click();
            await expect(page.locator(SUMMARY)).toHaveCount(0);
            await expect(
                page.locator('[data-rf-slot="media-card"]')
            ).toHaveCount(1);
            const query = new URLSearchParams(
                new URL(page.url()).hash.split('?')[1]
            );
            expect(Object.fromEntries(query)).toEqual({
                sort: 'DateCreated',
                order: 'Descending',
                density: 'compact',
                view: 'list'
            });
            // The grid sends tie-breakers after the chosen order.
            await expect
                .poll(() => asked('sortBy'))
                .toMatch(/^DateCreated(,|$)/);
            for (const name of FILTERS)
                expect(asked(name), name).toBeUndefined();
            // On a phone, the filters are in the drawer whatever the theme says.
            const inDrawer = theme === 'official.glass' || layout === 'mobile';
            const fallback = page
                .locator(
                    inDrawer
                        ? '.rf-filter-drawer__trigger'
                        : '.rf-library-view__sort ~ * select'
                )
                .first();
            await expect(fallback).toBeFocused();
            // The order is no filter: it is in sight in both.
            await expect(page.getByLabel('Sort', { exact: true })).toHaveValue(
                'DateCreated'
            );
            if (inDrawer) {
                await fallback.click();
                await expect(page.getByRole('dialog')).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(fallback).toBeFocused();
            }
            // Shared URL/reload restores visible predicates; they are derived, not separately cached.
            await page.goto(`${BASE}?genre=Drama&studio=s2`);
            await page.reload();
            await expect(page.locator(`${SUMMARY} ${CHIP}`)).toHaveCount(2);
            await expect(page.locator(SUMMARY)).toContainText('Studio Two');
            await page
                .locator(SUMMARY)
                .getByRole('button', { name: 'Reset filters', exact: true })
                .click();
            await expect(
                page.locator('[data-rf-slot="media-card"]')
            ).toHaveCount(1);
            const geometry = await page.evaluate(() => ({
                width: window.innerWidth,
                document: document.documentElement.scrollWidth
            }));
            expect(geometry.document).toBeLessThanOrEqual(geometry.width);
        });
    }
}
