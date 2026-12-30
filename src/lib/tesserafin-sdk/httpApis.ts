import type { TesserafinApi } from './client';

type ApiConstructor<T> = new (
    configuration: TesserafinApi['configuration'],
    basePath?: string,
    axios?: TesserafinApi['axiosInstance']
) => T;

/** Loads generated endpoints on demand. Capture the request's connection before loading. */
function loadApi<T>(load: () => Promise<ApiConstructor<T>>) {
    return async (api: TesserafinApi): Promise<T> => {
        const { configuration, axiosInstance } = api;
        const Api = await load();
        return new Api(configuration, undefined, axiosInstance);
    };
}

export const loadArtistApi = loadApi(() =>
    import('./generated/api/artist-api').then(({ ArtistApi }) => ArtistApi)
);

export const loadAuthenticationApi = loadApi(() =>
    import('./generated/api/authentication-api').then(
        ({ AuthenticationApi }) => AuthenticationApi
    )
);

export const loadFilterApi = loadApi(() =>
    import('./generated/api/filter-api').then(({ FilterApi }) => FilterApi)
);

export const loadGenreApi = loadApi(() =>
    import('./generated/api/genre-api').then(({ GenreApi }) => GenreApi)
);

export const loadLibraryApi = loadApi(() =>
    import('./generated/api/library-api').then(({ LibraryApi }) => LibraryApi)
);

export const loadLiveTvApi = loadApi(() =>
    import('./generated/api/live-tv-api').then(({ LiveTvApi }) => LiveTvApi)
);

export const loadMovieApi = loadApi(() =>
    import('./generated/api/movie-api').then(({ MovieApi }) => MovieApi)
);

export const loadPasskeysApi = loadApi(() =>
    import('./generated/api/passkeys-api').then(
        ({ PasskeysApi }) => PasskeysApi
    )
);

export const loadPersonApi = loadApi(() =>
    import('./generated/api/person-api').then(({ PersonApi }) => PersonApi)
);

export const loadPlaylistApi = loadApi(() =>
    import('./generated/api/playlist-api').then(
        ({ PlaylistApi }) => PlaylistApi
    )
);

export const loadShowApi = loadApi(() =>
    import('./generated/api/show-api').then(({ ShowApi }) => ShowApi)
);

export const loadStudioApi = loadApi(() =>
    import('./generated/api/studio-api').then(({ StudioApi }) => StudioApi)
);

export const loadSubtitleApi = loadApi(() =>
    import('./generated/api/subtitle-api').then(
        ({ SubtitleApi }) => SubtitleApi
    )
);

export const loadSystemApi = loadApi(() =>
    import('./generated/api/system-api').then(({ SystemApi }) => SystemApi)
);

export const loadUserApi = loadApi(() =>
    import('./generated/api/user-api').then(({ UserApi }) => UserApi)
);

export const loadUserDataApi = loadApi(() =>
    import('./generated/api/user-data-api').then(
        ({ UserDataApi }) => UserDataApi
    )
);

export const loadPlaybackCredentialsApi = loadApi(() =>
    import('./generated/api/playback-credentials-api').then(
        ({ PlaybackCredentialsApi }) => PlaybackCredentialsApi
    )
);
