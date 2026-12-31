/** Two users of one server, and the packs each of them sees. */
import {
    ALBUM,
    BOOK,
    EPISODE,
    type Item,
    MOVIE,
    SERIES,
    itemAnswers
} from '../../support/items';
import { photoAnswers } from '../../support/photos';
import { type Packs, packAnswers } from '../../support/packs';
import type { ServerOptions, User } from '../../support/server';
import type { Serve } from '../../support/test';

const drawn = (item: Item): Item => ({
    ...item,
    ImageTags: { Primary: `${item.Id}-poster` }
});
const FILM = drawn(MOVIE);
/** It has no image of its own, so its card shows the one of its series. */
const TAIL: Item = { ...EPISODE, SeriesPrimaryImageTag: `${SERIES.Id}-poster` };
const RECORD = drawn(ALBUM);
const NOVEL = drawn(BOOK);
const BARE: Item = {
    ...MOVIE,
    Id: 'movie-2',
    Name: 'Fixture Movie Without Artwork'
};

export const MANAGER: User = {
    id: 'user-a',
    name: 'Manager',
    policy: { EnableContentPackManagement: true }
};
export const VIEWER: User = { id: 'user-a', name: 'Viewer' };
/** May manage packs without having been given the right. */
export const ADMINISTRATOR: User = {
    id: 'user-a',
    name: 'Administrator',
    policy: { IsAdministrator: true }
};
export const OTHER_MANAGER: User = { ...MANAGER, id: 'user-b' };

/** Not in the order of the alphabet, and nine films announced where the page gets four items. */
const packs = (): Packs => ({
    packs: [
        {
            Id: 'pack-weeknights',
            Name: 'Weeknights',
            Description: 'Short things, on a school night.',
            VisibleItemCount: 9,
            RepresentativeItemId: FILM.Id,
            items: [FILM, TAIL, RECORD, NOVEL]
        },
        {
            Id: 'pack-archive',
            Name: 'Archive',
            VisibleItemCount: 1,
            items: [BARE]
        },
        {
            Id: 'pack-empty',
            Name: 'Nothing yet',
            VisibleItemCount: 0,
            items: []
        }
    ],
    memberships: { [FILM.Id]: ['pack-weeknights'] }
});

/** The first pack holds less for this user, the second is not there, and one is theirs alone. */
export const otherPacks = (): Packs => ({
    packs: [
        {
            Id: 'pack-weeknights',
            Name: 'Weeknights',
            Description: 'Short things, on a school night.',
            VisibleItemCount: 2,
            RepresentativeItemId: NOVEL.Id,
            items: [NOVEL]
        },
        {
            Id: 'pack-solo',
            Name: 'B only',
            VisibleItemCount: 1,
            RepresentativeItemId: RECORD.Id,
            items: [RECORD]
        }
    ],
    memberships: { [NOVEL.Id]: ['pack-weeknights'] }
});

export const noPacks = (): Packs => ({ packs: [], memberships: {} });

type Options = Parameters<Serve>[0] & { user?: User; packs?: Packs };

/** A server with these packs, seen by this user. */
export const servePacks = (
    serve: Serve,
    { user = MANAGER, packs: mine = packs(), ...options }: Options = {}
) =>
    serve({
        ...(options satisfies ServerOptions),
        users: [structuredClone(user)],
        answers: [
            packAnswers(mine),
            photoAnswers,
            itemAnswers([FILM, TAIL, RECORD, NOVEL, BARE])
        ]
    });
