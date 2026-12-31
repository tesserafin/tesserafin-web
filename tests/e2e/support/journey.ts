import { expect, type Browser, type Page } from '@playwright/test';

import { navSearch, searchResultCard, signIn } from './b2';
import { type ApiSession, signInToApi, withApi } from './server';

/** What the journeys through several videos on a real server share: a viewer, and what they do. */

const PASSWORD = 'journey-password';
const TICKS_PER_SECOND = 10_000_000;

export interface Video {
    Id: string;
    Name: string;
    Type: string;
    ParentIndexNumber?: number;
    IndexNumber?: number;
    UserData: { Played: boolean; PlaybackPositionTicks: number };
}

/** An episode by its number, a film by its name. */
export const labelOf = ({
    Type,
    Name,
    ParentIndexNumber,
    IndexNumber
}: Video) =>
    Type === 'Episode'
        ? `S${String(ParentIndexNumber).padStart(2, '0')}E${String(IndexNumber).padStart(2, '0')}`
        : Name;

/** A viewer who has watched nothing yet, and what the server knows of them. */
export class Viewer {
    private constructor(
        readonly name: string,
        readonly session: ApiSession,
        /** The series or the film the journey starts from. */
        readonly start: { Id: string; Name: string }
    ) {}

    static async create(type: 'Series' | 'Movie' | 'Book', title: string) {
        const name = `journey-${Date.now()}`;
        await withApi(async ({ api }) => {
            const made = await api.post('/Users/New', {
                data: { Name: name, Password: PASSWORD }
            });
            expect(made.ok(), 'POST /Users/New').toBe(true);
        });
        const session = await signInToApi(name, PASSWORD);
        const found = await session.api.get('/Items', {
            params: {
                userId: session.userId,
                recursive: 'true',
                includeItemTypes: type,
                searchTerm: title
            }
        });
        const { Items } = (await found.json()) as { Items: Video[] };
        const start = Items.find((item) => item.Name === title);
        expect(start, `the server must have "${title}"`).toBeTruthy();
        return new Viewer(name, session, start!);
    }

    async remove() {
        await this.session.api.dispose();
        await withApi(({ api }) => api.delete(`/Users/${this.session.userId}`));
    }

    /** Every episode this viewer may see, by its number. */
    async episodes(): Promise<Map<string, Video>> {
        const answer = await this.session.api.get(
            `/Shows/${this.start.Id}/Episodes`,
            { params: { userId: this.session.userId, enableUserData: 'true' } }
        );
        expect(answer.status(), 'GET /Shows/{id}/Episodes').toBe(200);
        const { Items } = (await answer.json()) as { Items: Video[] };
        return new Map(Items.map((episode) => [labelOf(episode), episode]));
    }

    /** The library that what they watch is in. */
    async library(): Promise<string> {
        const answer = await this.session.api.get(
            `/Items/${this.start.Id}/Ancestors`,
            { params: { userId: this.session.userId } }
        );
        const ancestors = (await answer.json()) as Video[];
        const library = ancestors.find(
            ({ Type }) => Type === 'CollectionFolder'
        );
        expect(library, 'the library of the series').toBeTruthy();
        return library!.Id;
    }

    async hasWatched(itemId: string) {
        const answer = await this.session.api.post(
            `/UserPlayedItems/${itemId}`,
            { params: { userId: this.session.userId } }
        );
        expect(answer.ok(), 'POST /UserPlayedItems').toBe(true);
    }

    hasWatchedAll = () => this.hasWatched(this.start.Id);

    async stoppedAt(itemId: string, seconds: number) {
        const answer = await this.session.api.post(
            `/UserItems/${itemId}/UserData`,
            {
                params: { userId: this.session.userId },
                data: { PlaybackPositionTicks: seconds * TICKS_PER_SECOND }
            }
        );
        expect(answer.ok(), 'POST /UserItems/{id}/UserData').toBe(true);
    }

    /** What the server says that this viewer watches now on one device. */
    async isWatching(device: string): Promise<string | null> {
        const answer = await this.session.api.get('/Sessions');
        const sessions = (await answer.json()) as {
            UserId: string;
            DeviceId: string;
            NowPlayingItem?: Video;
        }[];
        const playing = sessions.find(
            ({ UserId, DeviceId, NowPlayingItem }) =>
                UserId === this.session.userId &&
                DeviceId === device &&
                NowPlayingItem
        );
        return playing ? labelOf(playing.NowPlayingItem!) : null;
    }

    /** Opens the page the journey starts from, on a device where nobody signed in yet. */
    async open(browser: Browser) {
        const context = await browser.newContext({ locale: 'en-US' });
        const page = await context.newPage();
        await signIn(page, this.name, PASSWORD);
        await navSearch(page).click();
        await page
            .locator('.rf-search__field input:visible')
            .first()
            .fill(this.start.Name);
        const card = searchResultCard(page);
        await expect(card).toBeVisible({ timeout: 25_000 });
        await card.focus();
        await card.press('Enter');
        await page.waitForURL('**/#/details?id=**');
        return page;
    }
}

/** What Play does on the page of an item, which says it. */
export const playButton = (page: Page, name: string | RegExp) =>
    page
        .locator('[data-detail-section="mainDetailButtons"]')
        .getByRole('button', { name });

export async function expectPlaying(viewer: Viewer, page: Page, label: string) {
    const device = await page.evaluate(() =>
        localStorage.getItem('_tesserafinDeviceId')
    );
    expect(device, 'the browser has a device id').toBeTruthy();
    await expect
        .poll(() => viewer.isWatching(device!), {
            timeout: 30_000,
            message: `${label} must play`
        })
        .toBe(label);
    await page.waitForFunction(() => {
        const video = document.querySelector('video');
        return !!video && !video.paused && video.readyState >= 3;
    });
}

export const seek = (page: Page, seconds: number) =>
    page.evaluate((to) => {
        const video = document.querySelector('video')!;
        video.currentTime = to < 0 ? video.duration + to : to;
    }, seconds);

/** Lets the video end by itself. */
export const watchTheEnd = (page: Page) => seek(page, -1.5);

export const audioButton = (page: Page) =>
    page.locator('[data-track-menu="audio"]');

export async function audioMenu(page: Page) {
    await page.mouse.move(400, 300);
    await audioButton(page).click();
    return page.getByRole('menu');
}

export async function expectFrench(page: Page) {
    const menu = await audioMenu(page);
    await expect(
        menu.getByRole('menuitemradio', { name: /French/ })
    ).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
}

export async function chooseFrench(page: Page) {
    const menu = await audioMenu(page);
    await menu.getByRole('menuitemradio', { name: /French/ }).click();
}
