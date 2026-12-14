type Catalog = 'Imdb' | 'Tmdb' | 'Tvdb' | 'TvMaze';

type SeriesSearch =
    | { title: string }
    | { catalog: Catalog; id: string }
    | { error: string };

const imdbTitle = /^tt\d{7,}$/i;
const catalogHosts = new Map<string, Catalog>([
    ['imdb.com', 'Imdb'],
    ['themoviedb.org', 'Tmdb'],
    ['thetvdb.com', 'Tvdb'],
    ['tvmaze.com', 'TvMaze']
]);
const catalogNames = new Map<string, Catalog>([
    ['imdb', 'Imdb'],
    ['tmdb', 'Tmdb'],
    ['themoviedb', 'Tmdb'],
    ['tvdb', 'Tvdb'],
    ['thetvdb', 'Tvdb'],
    ['tvmaze', 'TvMaze']
]);

function isNumericId(value: string) {
    return /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647;
}

export function parseSeriesSearch(input: string): SeriesSearch {
    const value = input.trim();
    if (imdbTitle.test(value)) {
        return { catalog: 'Imdb', id: value.toLowerCase() };
    }
    if (/^\d+$/.test(value)) {
        return { error: 'IdentifySeriesNumericId' };
    }
    if (/^tt\d/i.test(value) && !/\s/.test(value)) {
        return { error: 'IdentifySeriesInvalidLink' };
    }

    const bareHost =
        /^(?:(?:www|m)\.)?(?:imdb\.com|themoviedb\.org|thetvdb\.com|tvmaze\.com)(?:[/?#]|$)/i.test(
            value
        );
    if (!bareHost && !/^(?:[a-z][\w+.-]*:\/\/|www\.|\/\/)/i.test(value)) {
        return { title: value };
    }
    return parseCatalogLink(bareHost ? `https://${value}` : value);
}

function parseCatalogLink(value: string): SeriesSearch {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return { error: 'IdentifySeriesInvalidLink' };
    }
    if (
        !['https:', 'http:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.port
    ) {
        return { error: 'IdentifySeriesInvalidLink' };
    }
    const catalog = catalogHosts.get(url.hostname.replace(/^(www|m)\./, ''));
    if (!catalog) {
        return { error: 'IdentifySeriesUnsupportedCatalog' };
    }

    const { pathname } = url;
    if (catalog === 'Imdb') {
        const id = /^\/title\/(tt\d{7,})\/?$/i.exec(pathname)?.[1];
        return id
            ? { catalog, id: id.toLowerCase() }
            : { error: 'IdentifySeriesInvalidLink' };
    }

    if (
        /^\/(?:movie|movies|episodes?|seasons?|people)\//.test(pathname) ||
        /^\/(?:tv|series|shows)\/[^/]+\/(?:seasons?|episodes?)\//.test(pathname)
    ) {
        return { error: 'IdentifySeriesWrongMediaType' };
    }

    const paths = {
        Tmdb: /^\/tv\/(\d+)(?:-[^/]+)?\/?$/,
        Tvdb: /^\/(?:dereferrer\/)?series\/(\d+)\/?$/,
        TvMaze: /^\/shows\/(\d+)(?:\/[^/]+)?\/?$/
    };
    const id =
        paths[catalog].exec(pathname)?.[1] ??
        (catalog === 'Tvdb' ? tvdbQueryId(url) : null);
    if (id && isNumericId(id)) {
        return { catalog, id };
    }
    if (catalog === 'Tvdb' && /^\/series\/[^/]+\/?$/.test(pathname)) {
        return { error: 'IdentifySeriesTvdbSlug' };
    }
    return { error: 'IdentifySeriesInvalidLink' };
}

function tvdbQueryId(url: URL) {
    const isSeriesPage =
        /^\/series\/?$/.test(url.pathname) ||
        (url.pathname === '/' && url.searchParams.get('tab') === 'series');
    return isSeriesPage ? url.searchParams.get('id') : null;
}

export function seriesCatalogLink(
    provider: string | null | undefined,
    providerIds: Record<string, string> = {}
) {
    const name = provider?.toLowerCase();
    const urls = {
        Imdb: 'https://www.imdb.com/title/',
        Tmdb: 'https://www.themoviedb.org/tv/',
        Tvdb: 'https://www.thetvdb.com/dereferrer/series/',
        TvMaze: 'https://www.tvmaze.com/shows/'
    };
    const catalog = catalogNames.get(name ?? '');
    if (!catalog) {
        return;
    }
    const id = Object.entries(providerIds ?? {}).find(
        ([key]) => key.toLowerCase() === catalog.toLowerCase()
    )?.[1];
    if (id && (catalog === 'Imdb' ? imdbTitle.test(id) : isNumericId(id))) {
        return urls[catalog] + id;
    }
}
