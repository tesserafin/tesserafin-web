/** Two libraries of thousands of items, made up page by page as the grid asks for them. */
import type { Page } from '@playwright/test';

import { EPISODE, type Item, MOVIE, SERIES, itemAnswers } from './items';
import {
    type Answers,
    type Question,
    type Server,
    type ServerOptions,
    list
} from './server';
import { type Serve, expect } from './test';
import { MOVIES, SHOWS, viewAnswers } from './views';

/** How many there are of each kind, and where the one whose page opens hides. */
export const LONG = {
    Movie: { total: 12_000, opened: MOVIE, openedAt: 5_207 },
    Series: { total: 3_000, opened: SERIES, openedAt: 1_307 },
    Episode: { total: 9_000, opened: EPISODE, openedAt: 4_207 }
} as const;
export type Kind = keyof typeof LONG;

/** How many items the only genre holds. */
const DRAMAS = 300;

export const nameOf = (kind: Kind | 'Drama', index: number) =>
    `${kind} ${String(index).padStart(5, '0')}`;

/** The number in the name of an item, from the text of its card. */
export const indexOf = (text: string) =>
    Number(/\d{5}/.exec(text)?.[0] ?? Number.NaN);

export interface LongLibrary {
    answers: Answers[];
    totals: Record<Kind, number>;
    /** The opened item of this kind left the library: the ones after it move up. */
    removed?: Kind;
    /** The item at this index is the one before it, again. */
    repeatAt?: number;
}

const isPage = ({ query }: Question) =>
    [MOVIES.Id, SHOWS.Id].includes(query('parentId') ?? '');

export function longLibrary(): LongLibrary {
    const library: LongLibrary = {
        totals: {
            Movie: LONG.Movie.total,
            Series: LONG.Series.total,
            Episode: LONG.Episode.total
        },
        answers: [
            {
                'GET /Items': (question) => {
                    if (!isPage(question)) return undefined;
                    const { kind, start, limit, genre } = pageOf(question);
                    const total = genre ? DRAMAS : library.totals[kind];
                    const count = Math.min(limit, Math.max(0, total - start));
                    return list(
                        Array.from({ length: count }, (_, i) =>
                            itemAt(kind, start + i, genre)
                        ),
                        total,
                        start
                    );
                },
                'GET /Items/:id': ({ params }) => {
                    const [, name, index] =
                        /^(\w+)-(\d{5})$/.exec(params.id) ?? [];
                    const kind = (Object.keys(LONG) as Kind[]).find(
                        (key) => key.toLowerCase() === name
                    );
                    return kind && itemAt(kind, Number(index));
                }
            },
            viewAnswers(MOVIES, SHOWS),
            itemAnswers()
        ]
    };

    function itemAt(kind: Kind, position: number, genre?: string): Item {
        const { opened, openedAt } = LONG[kind];
        let index = position === library.repeatAt ? position - 1 : position;
        if (library.removed === kind && index >= openedAt) index += 1;
        const name = nameOf(genre ? 'Drama' : kind, index);
        return {
            ...opened,
            Id:
                index === openedAt && !genre
                    ? opened.Id
                    : name.replace(' ', '-').toLowerCase(),
            Name: name,
            ProductionYear: 2000
        };
    }
    return library;
}

const pageOf = ({ query }: Question) => ({
    kind: (query('includeItemTypes') ?? 'Movie') as Kind,
    start: Number(query('startIndex') ?? 0),
    limit: Number(query('limit') ?? 0),
    genre: query('genres')
});

/** The pages of items the grid asked for, in order. */
export const pagesAsked = (server: Server) =>
    server.asked('GET /Items').filter(isPage).map(pageOf);

/** Starts a server with the two libraries, opens this address and waits for the first cards. */
export async function openLibrary(
    page: Page,
    serve: Serve,
    url: string,
    options?: ServerOptions
) {
    const library = longLibrary();
    const server = await serve({ ...options, answers: library.answers });
    await page.goto(url);
    await expect(page.locator(CARD).first()).toBeVisible();
    return { library, server };
}

const CARD = '.rf-library-continuous a[data-rf-slot="media-card"]';

/** The card of the item whose page opens. */
export const openedCard = (page: Page, kind: Kind = 'Movie') =>
    page.locator(`${CARD}[href*="id=${LONG[kind].opened.Id}&"]`);

/** The card, or the cards, with this text. */
export const cardNamed = (page: Page, text: string) =>
    page.locator(CARD).filter({ hasText: text });
