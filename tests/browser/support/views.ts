/** The libraries of a user. */
import { type Answers, SERVER_ID, list } from './server';

const view = (Id: string, Name: string, CollectionType: string) => ({
    Id,
    Name,
    CollectionType,
    Type: 'CollectionFolder',
    IsFolder: true,
    ServerId: SERVER_ID
});

export const MOVIES = view('view-movies', 'Movies', 'movies');
export const SHOWS = view('view-shows', 'Shows', 'tvshows');
export const MUSIC = view('view-music', 'Music', 'music');

/** These libraries, and what their pages ask besides their items. */
export const viewAnswers = (...views: ReturnType<typeof view>[]): Answers => ({
    'GET /UserViews': list(views),
    'GET /Items/:id': ({ params }) => views.find(({ Id }) => Id === params.id),
    'GET /Items/Filters': { Genres: ['Drama'], Years: [2000] },
    'GET /Studios': list([])
});
