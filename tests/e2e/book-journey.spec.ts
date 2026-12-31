import type { Page } from '@playwright/test';

import { expect, test } from '../support/test';
import { Viewer } from './support/journey';

/** The books of a real server: "Book Probes" of its ci/serve-e2e.sh. */

interface Book {
    Name: string;
    ImageTags: Record<string, string>;
    People?: { Name: string }[];
    UserData: { Played: boolean; PlaybackPositionTicks: number };
}

const TICKS_OF_A_BOOK = 10_000_000;

test.describe('books on a real server', () => {
    test.setTimeout(120_000);
    let viewer: Viewer;

    test.afterEach(() => viewer.remove());

    const bookOf = async () => {
        const answer = await viewer.session.api.get(
            `/Items/${viewer.start.Id}`,
            { params: { userId: viewer.session.userId } }
        );
        return (await answer.json()) as Book;
    };

    const open = async (page: Page, name: string) => {
        await page
            .locator('.rf-item-details')
            .getByRole('button', { name, exact: true })
            .click();
        // With its first page the name of the chapter comes.
        await expect(page.locator('.rf-book__names p')).toHaveText(/Chapter/, {
            timeout: 20_000
        });
    };

    test('a novel keeps its place, and is read at its last page', async ({
        browser
    }) => {
        viewer = await Viewer.create('Book', 'The Slow Bell');
        const { ImageTags, People } = await bookOf();
        expect(ImageTags.Primary).toBeTruthy();
        expect(People?.map(({ Name }) => Name)).toEqual(['Inès Carrow']);

        const page = await viewer.open(browser);
        const line = page.getByRole('slider', { name: 'Place in the book' });
        await open(page, 'Read');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        await expect(line).not.toHaveValue('0');
        await page.keyboard.press('Escape');

        await expect
            .poll(async () => (await bookOf()).UserData.PlaybackPositionTicks)
            .toBeGreaterThan(0);
        const { UserData } = await bookOf();
        expect(UserData.Played).toBe(false);
        await open(page, 'Continue reading');
        await expect
            .poll(async () => Number(await line.inputValue()))
            .toBeCloseTo(UserData.PlaybackPositionTicks / TICKS_OF_A_BOOK, 2);

        await page.keyboard.press('End');
        await expect(line).toHaveValue('1');
        await page.keyboard.press('Escape');
        await expect
            .poll(async () => (await bookOf()).UserData)
            .toMatchObject({ Played: true, PlaybackPositionTicks: 0 });
        await expect(
            page
                .locator('.rf-item-details')
                .getByRole('button', { name: 'Read', exact: true })
        ).toBeVisible();
    });

    for (const name of ['Harbour Plans', 'Gulls'])
        test(`${name}: a book of pages keeps its page, and is read at the last`, async ({
            browser
        }) => {
            viewer = await Viewer.create('Book', name);
            const page = await viewer.open(browser);
            const count = page.locator('.rf-book__line > span');
            const button = (label: string) =>
                page
                    .locator('.rf-item-details')
                    .getByRole('button', { name: label, exact: true });

            await button('Read').click();
            await expect(count).toHaveText(/^1 \/ /, { timeout: 20_000 });
            await page.keyboard.press('ArrowRight');
            await expect(count).not.toHaveText(/^1 /);
            const left = await count.innerText();
            await page.keyboard.press('Escape');
            await expect
                .poll(
                    async () => (await bookOf()).UserData.PlaybackPositionTicks
                )
                .toBeGreaterThan(0);
            expect((await bookOf()).UserData.Played).toBe(false);

            await button('Continue reading').click();
            await expect(count).toHaveText(left);
            await page.keyboard.press('End');
            await expect(count).toHaveText(/(^|–)12 \/ 12$/);
            await page.keyboard.press('Escape');
            await expect
                .poll(async () => (await bookOf()).UserData)
                .toMatchObject({ Played: true, PlaybackPositionTicks: 0 });
            await expect(button('Read')).toBeVisible();
        });

    test('the server has what a PDF needs beside itself', async ({
        browser
    }) => {
        viewer = await Viewer.create('Book', 'Harbour Plans');
        const page = await viewer.open(browser);
        for (const name of [
            'pdf.worker.min.mjs',
            'cmaps/UniJIS-UTF16-H.bcmap',
            'standard_fonts/FoxitSerif.pfb',
            'standard_fonts/LiberationSans-Regular.ttf',
            'wasm/openjpeg.wasm',
            'iccs/CGATS001Compat-v2-micro.icc'
        ]) {
            const answer = await page.request.get(
                new URL(`libraries/pdfjs/${name}`, page.url().split('#')[0])
                    .href
            );
            expect(answer.status(), name).toBe(200);
        }
    });
});
