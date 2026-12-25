/** While Home waits for the server, everything stands where it will be: nothing moves when it arrives. */
import { MOVIE } from '../support/items';
import { list } from '../support/server';
import { expect, test } from '../support/test';
import { THEMES } from '../support/theme';
import { MOVIES, viewAnswers } from '../support/views';

for (const theme of THEMES)
    test(`the cards take the places kept for them, in ${theme}`, async ({
        page,
        serve
    }) => {
        let answer = () => {};
        const slow = new Promise<void>((resolve) => {
            answer = resolve;
        });
        const resuming = Array.from({ length: 12 }, (_, index) => ({
            ...MOVIE,
            Id: `movie-${index}`,
            UserData: { PlayedPercentage: 40 }
        }));
        await serve({
            theme,
            answers: [
                {
                    'GET /UserItems/Resume': async () => {
                        await slow;
                        return list(resuming);
                    }
                },
                viewAnswers(MOVIES)
            ]
        });
        await page.goto('/#/home');
        const places = (card: string) =>
            page.evaluate(
                (selector) =>
                    [
                        document.querySelector('[data-rf-slot="home-hero"]'),
                        document.querySelector(selector)
                    ].map((element) => {
                        const box = element?.getBoundingClientRect();
                        return (
                            box &&
                            [box.x, box.y, box.width, box.height].map(
                                Math.round
                            )
                        );
                    }),
                card
            );
        const coming = page.locator('.rf-loading-state__skeleton');
        await expect(coming.first()).toBeVisible({ timeout: 45_000 });
        await expect(page.locator('#home-libraries')).toBeVisible();
        const kept = await places('.rf-loading-state__skeleton');
        answer();
        await expect(
            page.locator('#home-continueWatching [data-rf-slot="media-card"]')
        ).toHaveCount(12);
        expect(
            await places('#home-continueWatching [data-rf-slot="media-card"]')
        ).toEqual(kept);
    });
