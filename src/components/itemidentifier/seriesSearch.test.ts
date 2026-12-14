import { describe, expect, it } from 'vitest';
import { parseSeriesSearch, seriesCatalogLink } from './seriesSearch';

describe('series search input', () => {
    it.each([
        [' Le Bureau des Légendes ', { title: 'Le Bureau des Légendes' }],
        ['TT0411008', { catalog: 'Imdb', id: 'tt0411008' }],
        [
            'https://www.imdb.com/title/tt0411008/?ref_=x',
            { catalog: 'Imdb', id: 'tt0411008' }
        ],
        ['themoviedb.org/tv/4607-lost', { catalog: 'Tmdb', id: '4607' }],
        [
            'https://thetvdb.com/dereferrer/series/73739',
            { catalog: 'Tvdb', id: '73739' }
        ],
        [
            'https://www.thetvdb.com/?tab=series&id=73739',
            { catalog: 'Tvdb', id: '73739' }
        ],
        [
            'https://www.tvmaze.com/shows/123/lost',
            { catalog: 'TvMaze', id: '123' }
        ]
    ])('parses %s', (input, expected) => {
        expect(parseSeriesSearch(input)).toEqual(expected);
    });

    it.each([
        ['123', 'IdentifySeriesNumericId'],
        ['tt123', 'IdentifySeriesInvalidLink'],
        ['https://www.imdb.com/name/nm1234567', 'IdentifySeriesInvalidLink'],
        [
            'https://www.themoviedb.org/movie/123',
            'IdentifySeriesWrongMediaType'
        ],
        [
            'https://www.themoviedb.org/tv/4607-lost/season/1/episode/1',
            'IdentifySeriesWrongMediaType'
        ],
        ['https://thetvdb.com/series/lost', 'IdentifySeriesTvdbSlug'],
        [
            'https://www.imdb.com.example.org/title/tt0411008/',
            'IdentifySeriesUnsupportedCatalog'
        ],
        [
            'https://other.example@www.imdb.com/title/tt0411008/',
            'IdentifySeriesInvalidLink'
        ]
    ])('gives feedback for %s', (input, error) => {
        expect(parseSeriesSearch(input)).toEqual({ error });
    });

    it('links to the result source when there is a known catalog ID', () => {
        expect(
            seriesCatalogLink('TVmaze', { Imdb: 'tt0411008', TvMaze: '123' })
        ).toBe('https://www.tvmaze.com/shows/123');
        expect(
            seriesCatalogLink('TheMovieDb', { Imdb: 'tt0411008' })
        ).toBeUndefined();
        expect(
            seriesCatalogLink('TheMovieDb', { Tmdb: '../../movie/123' })
        ).toBeUndefined();
    });
});
