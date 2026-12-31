import { expect, test } from '../support/test';
import { signIn } from './support/b2';
import { BASE_URL, withApi } from './support/server';

/** An administrator corrects the intro and the credits of an episode, and the player offers to skip it from then on. */

const SERIES = 'Long Series';
const TICKS_PER_SECOND = 10_000_000;

interface Segment {
    Type: string;
    Origin: string;
    StartTicks: number;
    EndTicks: number;
}

test('an intro set by hand is offered by the player, until there is none', async ({
    page
}) => {
    const episodeId = await withApi(async ({ api, userId }) => {
        const idOfFirst = async (path: string, params = {}) => {
            const answer = await api.get(path, {
                params: { userId, limit: 1, ...params }
            });
            const { Items } = (await answer.json()) as {
                Items: { Id: string }[];
            };
            expect(Items, `GET ${path}`).toHaveLength(1);
            return Items[0].Id;
        };
        const seriesId = await idOfFirst('/Items', {
            recursive: 'true',
            includeItemTypes: 'Series',
            searchTerm: SERIES
        });
        return idOfFirst(`/Shows/${seriesId}/Episodes`);
    });
    const segments = () =>
        withApi(async ({ api }) => {
            const answer = await api.get(`/MediaSegments/${episodeId}`);
            return ((await answer.json()) as { Items: Segment[] }).Items;
        });
    const editSegments = async () => {
        await page
            .locator('[data-detail-section="mainDetailButtons"]')
            .getByRole('button', { name: 'More' })
            .click();
        await page.getByText('Edit intro and credits', { exact: true }).click();
        return page.getByRole('dialog', { name: 'Edit intro and credits' });
    };

    try {
        await signIn(page);
        await page.goto(`${BASE_URL}/web/#/details?id=${episodeId}`);

        const dialog = await editSegments();
        await expect(dialog).toContainText('Nothing is known about it.');
        await dialog.getByLabel('Start').fill('0:00');
        await dialog.getByLabel('End').fill('0:12');
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect(dialog).toHaveCount(0);
        expect(await segments()).toMatchObject([
            {
                Origin: 'Manual',
                StartTicks: 0,
                EndTicks: 12 * TICKS_PER_SECOND
            }
        ]);

        await page
            .locator('[data-detail-section="mainDetailButtons"]')
            .getByRole('button', { name: /^Play/ })
            .click();
        await page.getByRole('button', { name: 'Skip Intro' }).click();
        await expect
            .poll(() =>
                page.evaluate(
                    () => document.querySelector('video')?.currentTime ?? 0
                )
            )
            .toBeGreaterThanOrEqual(11.9);
        await page.goBack();

        const again = await editSegments();
        await expect(again).toContainText('It was set by hand.');
        await expect(again.getByLabel('End')).toHaveValue('0:12');
        await again.getByRole('button', { name: 'There is none' }).click();
        await expect(again).toHaveCount(0);
        expect(await segments()).toEqual([]);

        const credits = await editSegments();
        await credits.getByRole('button', { name: 'Credits' }).click();
        await expect(credits).toContainText('Nothing is known about it.');
        await credits.getByLabel('Start').fill('0:15');
        await credits.getByLabel('End').fill('5:00');
        await credits.getByRole('button', { name: 'Save' }).click();
        await expect(credits.getByRole('alert')).toHaveText(
            'The episode is shorter than that.'
        );
        await credits.getByLabel('End').fill('0:19');
        await credits.getByRole('button', { name: 'Save' }).click();
        await expect(credits).toHaveCount(0);
        expect(await segments()).toMatchObject([
            { Type: 'Outro', Origin: 'Manual' }
        ]);
    } finally {
        await withApi(async ({ api, userId }) => {
            await api.delete(`/MediaSegments/${episodeId}/Intro`);
            await api.delete(`/MediaSegments/${episodeId}/Outro`);
            await api.post(`/UserItems/${episodeId}/UserData`, {
                params: { userId },
                data: { PlaybackPositionTicks: 0 }
            });
        });
    }
});
