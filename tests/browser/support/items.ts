/** One item of each kind, and what the page of an item asks about it. */
import { type Answers, SERVER_ID, list, reply } from './server';

export interface Item {
    Id: string;
    Name: string;
    Type: string;
    [field: string]: unknown;
}

const item = (
    Id: string,
    Name: string,
    Type: string,
    fields: Record<string, unknown> = {}
): Item => ({
    Id,
    Name,
    Type,
    ServerId: SERVER_ID,
    People: [],
    ImageTags: {},
    UserData: {
        Key: Id,
        PlaybackPositionTicks: 0,
        Played: false,
        IsFavorite: false
    },
    ...fields
});

/** A version with a choice of sound and of subtitles. */
const version = (Id: string, Name: string) => ({
    Id,
    Name,
    Type: 'Default',
    Container: 'mkv',
    SupportsDirectPlay: true,
    SupportsDirectStream: true,
    SupportsTranscoding: false,
    DefaultAudioStreamIndex: 1,
    DefaultSubtitleStreamIndex: 3,
    MediaStreams: [
        {
            Index: 0,
            Type: 'Video',
            Codec: 'h264',
            DisplayTitle: '1080p H264',
            Width: 1920,
            Height: 1080
        },
        {
            Index: 1,
            Type: 'Audio',
            DisplayTitle: 'English AAC',
            IsDefault: true
        },
        { Index: 2, Type: 'Audio', DisplayTitle: 'French AC3' },
        {
            Index: 3,
            Type: 'Subtitle',
            DisplayTitle: 'English SRT',
            IsDefault: true
        },
        { Index: 4, Type: 'Subtitle', DisplayTitle: 'French PGS' }
    ]
});

const PEOPLE = [
    { Id: 'person-1', Name: 'Fixture Director', Type: 'Director' },
    {
        Id: 'person-2',
        Name: 'Fixture Actor',
        Type: 'Actor',
        Role: 'Someone'
    }
];

export const MOVIE = item('movie-1', 'Fixture Movie', 'Movie', {
    MediaType: 'Video',
    CanDelete: true,
    RunTimeTicks: 60_000_000_000,
    ProductionYear: 2026,
    Overview: 'What happens in the movie.',
    Taglines: ['A fixture tagline.'],
    Tags: ['fixture-tag'],
    Genres: ['Drama'],
    GenreItems: [{ Id: 'genre-1', Name: 'Drama' }],
    Studios: [{ Id: 'studio-1', Name: 'Fixture Studio' }],
    People: PEOPLE,
    MediaSources: [
        version('movie-1', 'Version A'),
        version('movie-1-alt', 'Version B')
    ]
});

/** The film after `MOVIE` in its saga. */
export const SEQUEL = item('movie-2', 'Fixture Sequel', 'Movie', {
    MediaType: 'Video',
    ProductionYear: 2028,
    MediaSources: [version('movie-2', 'Only version')]
});

const SAGA = { Name: 'Fixture Saga', Films: [MOVIE, SEQUEL] };

export const SERIES = item('series-1', 'Fixture Series', 'Series', {
    IsFolder: true,
    IsSeries: true,
    Status: 'Continuing',
    Overview: 'What happens in the series.'
});

export const SEASON = item('season-1', 'Season 1', 'Season', {
    IsFolder: true,
    IsSeries: true,
    SeriesId: SERIES.Id,
    SeriesName: SERIES.Name,
    IndexNumber: 1
});

export const EPISODES = [1, 2, 3].map((IndexNumber) =>
    item(`episode-${IndexNumber}`, `Episode ${IndexNumber}`, 'Episode', {
        MediaType: 'Video',
        SeriesId: SERIES.Id,
        SeriesName: SERIES.Name,
        SeasonId: SEASON.Id,
        SeasonName: SEASON.Name,
        IndexNumber,
        ParentIndexNumber: 1,
        RunTimeTicks: 24_000_000_000,
        Overview: 'What happens in the episode.',
        MediaSources: [version(`episode-${IndexNumber}`, 'Only version')]
    })
);
export const [EPISODE] = EPISODES;

export const ALBUM = item('album-1', 'Fixture Album', 'MusicAlbum', {
    IsFolder: true,
    ProductionYear: 2026,
    AlbumArtists: [{ Id: 'artist-1', Name: 'Fixture Artist' }],
    ArtistItems: [{ Id: 'artist-1', Name: 'Fixture Artist' }]
});

export const ARTIST = item('artist-1', 'Fixture Artist', 'MusicArtist', {
    IsFolder: true
});

export const BOOK = item('book-1', 'Fixture Book', 'Book', {
    MediaType: 'Book'
});

export const PERSON = item('person-1', 'Fixture Person', 'Person', {
    PremiereDate: '1970-01-01T00:00:00.0000000Z',
    ProductionLocations: ['Somewhere'],
    Overview: 'A fixture biography.'
});

const SERIES_TIMER = item(
    'seriestimer-1',
    'Fixture Series Timer',
    'SeriesTimer',
    {
        StartDate: '2026-01-01T20:00:00.0000000Z',
        EndDate: '2026-01-01T21:00:00.0000000Z'
    }
);

const ITEMS = [
    MOVIE,
    SEQUEL,
    SERIES,
    SEASON,
    ...EPISODES,
    ALBUM,
    BOOK,
    PERSON
] as const;

/** The items above, and what their pages ask. An item with an image has a drawn one. */
export const itemAnswers = (items: readonly Item[] = ITEMS): Answers => ({
    // One of its people too: staying on a link asks for what it opens.
    'GET /Items/:id': ({ params }) =>
        items.find(({ Id }) => Id === params.id) ??
        (PEOPLE.some(({ Id }) => Id === params.id)
            ? { ...PERSON, Id: params.id }
            : undefined),
    'GET /Items/:id/Ancestors': [],
    'GET /Items/:id/Collections': list([]),
    'GET /Items/:id/Similar': list([]),
    'GET /Items/:id/Images/Primary': ({ params }) => {
        const drawn = [...items, ...ITEMS].find(({ Id }) => Id === params.id);
        return drawn && reply(200, poster(drawn), 'image/svg+xml');
    },
    'GET /Movies/:id/Saga': ({ params }) =>
        SAGA.Films.some(({ Id }) => Id === params.id) ? SAGA : reply(204),
    'GET /Shows/:id/Seasons': list([SEASON]),
    'GET /Shows/:id/Episodes': list(EPISODES),
    'GET /LiveTv/Programs': list([]),
    'GET /LiveTv/SeriesTimers/:id': SERIES_TIMER,
    'POST /UserPlayedItems/:id': { Played: true },
    'POST /UserFavoriteItems/:id': { IsFavorite: true }
});

/** A poster of its own colour, with the name of the item on it. */
function poster({ Id, Name, Type }: Item): string {
    const hue = [...Id].reduce(
        (sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360,
        0
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450" width="300" height="450">
<rect width="300" height="450" fill="hsl(${hue} 55% 32%)"/>
<text x="20" y="372" font-family="sans-serif" font-size="26" fill="#fff">${Name}</text>
<text x="20" y="404" font-family="sans-serif" font-size="18" fill="#cfd8e3">${Type}</text>
</svg>`;
}
