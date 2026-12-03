import type { ApiClient } from './sessionClient';
import type {
    AllThemeMediaResult,
    BaseItemDto,
    BaseItemDtoQueryResult,
    BufferRequestDto,
    ClientCapabilitiesDto,
    CountryInfo,
    CultureDto,
    DisplayPreferencesDto,
    FileSystemEntryInfo,
    GeneralCommand,
    GroupInfoDto,
    GuideInfo,
    IgnoreWaitRequestDto,
    ImageInfo,
    ImageProviderInfo,
    ImageType,
    ItemCounts,
    MovePlaylistItemRequestDto,
    NewGroupRequestDto,
    NextItemRequestDto,
    ParentalRating,
    PingRequestDto,
    PlaybackProgressInfo,
    PlaybackStartInfo,
    PlaybackStopInfo,
    PlaystateCommand,
    PreviousItemRequestDto,
    QueryFiltersLegacy,
    QueueRequestDto,
    ReadyRequestDto,
    RecommendationDto,
    RemoteImageResult,
    RemoveFromPlaylistRequestDto,
    SeekRequestDto,
    SeriesTimerInfoDto,
    SeriesTimerInfoDtoQueryResult,
    SessionInfoDto,
    SetPlaylistItemRequestDto,
    SetRepeatModeRequestDto,
    SetShuffleModeRequestDto,
    SystemInfo,
    TimerInfoDto,
    TimerInfoDtoQueryResult,
    UserConfiguration,
    UserDto,
    UserItemDataDto,
    UserPolicy,
    UtcTimeResponse,
    VirtualFolderInfo
} from './generated/models';

export interface SessionOperations {
    addMediaPath(
        virtualFolderName: string,
        mediaPath: string,
        networkSharePath: string,
        refreshLibrary?: boolean
    ): Promise<void>;
    addVirtualFolder(
        name: string,
        type?: string,
        refreshLibrary?: boolean,
        libraryOptions?: any
    ): Promise<void>;
    cancelLiveTvSeriesTimer(id: string): Promise<void>;
    cancelLiveTvTimer(id: string): Promise<void>;
    createLiveTvSeriesTimer(item: string): Promise<void>;
    createLiveTvTimer(item: string): Promise<void>;
    createSyncPlayGroup(options?: NewGroupRequestDto): Promise<void>;
    deleteDevice(deviceId: string): Promise<void>;
    deleteItemImage(
        itemId: string,
        imageType: ImageType,
        imageIndex?: number
    ): Promise<void>;
    deleteItem(itemId: string): Promise<void>;
    deleteUserImage(
        userId: string,
        imageType: ImageType,
        imageIndex?: number
    ): Promise<void>;
    deleteUser(userId: string): Promise<void>;
    downloadRemoteImage(options: any): Promise<void>;
    getAdditionalVideoParts(
        userId: string | undefined,
        itemId: string
    ): Promise<BaseItemDtoQueryResult>;
    getAlbumArtists(
        userId: string,
        options?: any
    ): Promise<BaseItemDtoQueryResult>;
    getAncestorItems(itemId: string, userId?: string): Promise<BaseItemDto[]>;
    getArtist(name: string, userId?: string): Promise<BaseItemDto>;
    getArtists(userId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getAvailableRemoteImages(options: any): Promise<RemoteImageResult>;
    getCountries(): Promise<CountryInfo[]>;
    getCultures(): Promise<CultureDto[]>;
    getDirectoryContents(
        path: string,
        options?: any
    ): Promise<FileSystemEntryInfo[]>;
    getDisplayPreferences(
        id: string,
        userId: string,
        app: string
    ): Promise<DisplayPreferencesDto>;
    getDrives(): Promise<FileSystemEntryInfo[]>;
    getEpisodes(itemId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getFilters(options?: any): Promise<QueryFiltersLegacy>;
    getGenre(name: string, userId?: string): Promise<BaseItemDto>;
    getGenres(userId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getInstantMixFromItem(
        itemId: string,
        options?: any
    ): Promise<BaseItemDtoQueryResult>;
    getIntros(itemId: string): Promise<BaseItemDtoQueryResult>;
    getItemCounts(userId?: string): Promise<ItemCounts>;
    getItemImageInfos(itemId: string): Promise<ImageInfo[]>;
    getItems(userId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getItem(userId: string, itemId: string): Promise<BaseItemDto>;
    getLatestItems(options?: any): Promise<BaseItemDto[]>;
    getLiveTvChannel(id: string, userId?: string): Promise<BaseItemDto>;
    getLiveTvChannels(options?: any): Promise<BaseItemDtoQueryResult>;
    getLiveTvGuideInfo(userId: string): Promise<GuideInfo>;
    getLiveTvProgram(id: string, userId?: string): Promise<BaseItemDto>;
    getLiveTvPrograms(options?: any): Promise<BaseItemDtoQueryResult>;
    getLiveTvRecommendedPrograms(
        options?: any
    ): Promise<BaseItemDtoQueryResult>;
    getLiveTvRecordings(options?: any): Promise<BaseItemDtoQueryResult>;
    getLiveTvSeriesTimer(id: string): Promise<SeriesTimerInfoDto>;
    getLiveTvSeriesTimers(
        options?: any
    ): Promise<SeriesTimerInfoDtoQueryResult>;
    getLiveTvTimer(id: string): Promise<TimerInfoDto>;
    getLiveTvTimers(options?: any): Promise<TimerInfoDtoQueryResult>;
    getLocalTrailers(userId: string, itemId: string): Promise<BaseItemDto[]>;
    getMovieRecommendations(options?: any): Promise<RecommendationDto[]>;
    getMusicGenre(name: string, userId?: string): Promise<BaseItemDto>;
    getNamedConfiguration(name: string): Promise<any>;
    getNewLiveTvTimerDefaults(options?: any): Promise<SeriesTimerInfoDto>;
    getNextUpEpisodes(options?: any): Promise<BaseItemDtoQueryResult>;
    getParentalRatings(): Promise<ParentalRating[]>;
    getParentPath(path: string): Promise<string>;
    getPeople(userId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getPerson(name: string, userId?: string): Promise<BaseItemDto>;
    getPublicUsers(): Promise<UserDto[]>;

    getRecordingFolders(userId: string): Promise<BaseItemDtoQueryResult>;
    getRemoteImageProviders(options: any): Promise<ImageProviderInfo[]>;
    getResumableItems(
        userId: string,
        options?: any
    ): Promise<BaseItemDtoQueryResult>;
    getRootFolder(userId: string): Promise<BaseItemDto>;
    getSeasons(itemId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getServerTime(): Promise<UtcTimeResponse>;
    getSessions(options?: any): Promise<SessionInfoDto[]>;
    getSimilarItems(
        itemId: string,
        options?: any
    ): Promise<BaseItemDtoQueryResult>;
    getSpecialFeatures(userId: string, itemId: string): Promise<BaseItemDto[]>;
    getStudios(userId: string, options?: any): Promise<BaseItemDtoQueryResult>;
    getSyncPlayGroups(): Promise<GroupInfoDto[]>;
    getSystemInfo(): Promise<SystemInfo>;
    getThemeMedia(
        userId: string | undefined,
        itemId: string,
        inherit?: boolean
    ): Promise<AllThemeMediaResult>;
    getUpcomingEpisodes(options?: any): Promise<BaseItemDtoQueryResult>;
    getUsers(options?: any): Promise<UserDto[]>;
    getUser(userId: string): Promise<UserDto>;
    getUserViews(
        options?: any,
        userId?: string
    ): Promise<BaseItemDtoQueryResult>;
    getVirtualFolders(): Promise<VirtualFolderInfo[]>;
    joinSyncPlayGroup(options?: any): Promise<void>;
    leaveSyncPlayGroup(): Promise<void>;
    markPlayed(
        userId: string,
        itemId: string,
        date: Date
    ): Promise<UserItemDataDto>;
    markUnplayed(
        userId: string,
        itemId: string,
        date: Date
    ): Promise<UserItemDataDto>;
    refreshItem(itemId: string, options?: any): Promise<void>;
    removeMediaPath(
        virtualFolderName: string,
        mediaPath: string,
        refreshLibrary?: boolean
    ): Promise<void>;
    removeVirtualFolder(name: string, refreshLibrary?: boolean): Promise<void>;
    renameVirtualFolder(
        name: string,
        newName: string,
        refreshLibrary?: boolean
    ): Promise<void>;
    reportCapabilities(capabilities: ClientCapabilitiesDto): Promise<void>;
    reportPlaybackProgress(options: PlaybackProgressInfo): Promise<void>;
    reportPlaybackStart(options: PlaybackStartInfo): Promise<void>;
    reportPlaybackStopped(options: PlaybackStopInfo): Promise<void>;
    requestSyncPlayBuffering(options?: BufferRequestDto): Promise<void>;
    requestSyncPlayMovePlaylistItem(
        options?: MovePlaylistItemRequestDto
    ): Promise<void>;
    requestSyncPlayNextItem(options?: NextItemRequestDto): Promise<void>;
    requestSyncPlayPause(): Promise<void>;
    requestSyncPlayPreviousItem(
        options?: PreviousItemRequestDto
    ): Promise<void>;
    requestSyncPlayQueue(options?: QueueRequestDto): Promise<void>;
    requestSyncPlayReady(options?: ReadyRequestDto): Promise<void>;
    requestSyncPlayRemoveFromPlaylist(
        options?: RemoveFromPlaylistRequestDto
    ): Promise<void>;
    requestSyncPlaySeek(options?: SeekRequestDto): Promise<void>;
    requestSyncPlaySetIgnoreWait(options?: IgnoreWaitRequestDto): Promise<void>;
    requestSyncPlaySetNewQueue(options?: NewGroupRequestDto): Promise<void>;
    requestSyncPlaySetPlaylistItem(
        options?: SetPlaylistItemRequestDto
    ): Promise<void>;
    requestSyncPlaySetRepeatMode(
        options?: SetRepeatModeRequestDto
    ): Promise<void>;
    requestSyncPlaySetShuffleMode(
        options?: SetShuffleModeRequestDto
    ): Promise<void>;
    requestSyncPlayUnpause(): Promise<void>;
    resetUserPassword(userId: string): Promise<void>;
    restartServer(): Promise<void>;
    sendCommand(sessionId: string, command: any): Promise<void>;
    sendMessageCommand(
        sessionId: string,
        options: GeneralCommand
    ): Promise<void>;
    sendPlayCommand(
        sessionId: string,
        options: Record<string, unknown>
    ): Promise<void>;
    sendPlayStateCommand(
        sessionId: string,
        command: PlaystateCommand,
        options?: any
    ): Promise<void>;
    sendSyncPlayPing(options?: PingRequestDto): Promise<void>;
    startScheduledTask(id: string): Promise<void>;
    updateDisplayPreferences(
        id: string,
        obj: DisplayPreferencesDto,
        userId: string,
        app: string
    ): Promise<void>;
    updateFavoriteStatus(
        userId: string,
        itemId: string,
        isFavorite: boolean
    ): Promise<UserItemDataDto>;
    updateItemImageIndex(
        itemId: string,
        imageType: ImageType,
        imageIndex: number,
        newIndex: number
    ): Promise<any>;
    updateItem(item: BaseItemDto): Promise<void>;
    updateLiveTvSeriesTimer(item: SeriesTimerInfoDto): Promise<void>;
    updateLiveTvTimer(item: TimerInfoDto): Promise<void>;
    updateMediaPath(virtualFolderName: string, pathInfo: any): Promise<void>;
    updateNamedConfiguration(name: string, configuration: any): Promise<void>;
    updateUserConfiguration(
        userId: string,
        configuration: UserConfiguration
    ): Promise<void>;
    updateUserPassword(
        userId: string,
        currentPassword: string,
        newPassword: string
    ): Promise<void>;
    updateUserPolicy(userId: string, policy: UserPolicy): Promise<void>;
    updateUser(user: UserDto): Promise<void>;
    updateVirtualFolderOptions(id: string, libraryOptions?: any): Promise<void>;
    uploadItemImage(
        itemId: string,
        imageType: ImageType,
        file: File
    ): Promise<void>;
    uploadUserImage(
        userId: string,
        imageType: ImageType,
        file: File
    ): Promise<void>;
    cancelPackageInstallation(id: string): Promise<void>;
}

type Operations = {
    [Name in keyof SessionOperations]: (
        this: ApiClient,
        ...args: Parameters<SessionOperations[Name]>
    ) => ReturnType<SessionOperations[Name]>;
};

function bindRoutes<Name extends string, Args extends unknown[], Result>(
    routes: Record<Name, string>,
    send: (this: ApiClient, path: string, ...args: Args) => Result
): Record<Name, (this: ApiClient, ...args: Args) => Result> {
    return Object.fromEntries(
        Object.entries<string>(routes).map(([name, path]) => [
            name,
            function (this: ApiClient, ...args: Args) {
                return send.call(this, path, ...args);
            }
        ])
    ) as Record<Name, (this: ApiClient, ...args: Args) => Result>;
}

const segment = (value: string | number) => encodeURIComponent(value);
const itemPath = (id: string) => `/Items/${segment(id)}`;
const userPath = (id: string) => `/Users/${segment(id)}`;
const tvPath = (name: string, id?: string | null) =>
    `/LiveTv/${name}${id == null ? '' : `/${segment(id)}`}`;
const libraryFolders = '/Library/VirtualFolders';

// Screen-level operations use the current server contract and the connection's request transport.
const reads = {
    getCountries: '/Localization/Countries',
    getCultures: '/Localization/Cultures',
    getDrives: '/Environment/Drives',
    getFilters: '/Items/Filters2',
    getLiveTvChannels: '/LiveTv/Channels',
    getLiveTvGuideInfo: '/LiveTv/GuideInfo',
    getLiveTvRecommendedPrograms: '/LiveTv/Programs/Recommended',
    getLiveTvRecordings: '/LiveTv/Recordings',
    getLiveTvSeriesTimers: '/LiveTv/SeriesTimers',
    getLiveTvTimers: '/LiveTv/Timers',
    getMovieRecommendations: '/Movies/Recommendations',
    getNewLiveTvTimerDefaults: '/LiveTv/Timers/Defaults',
    getNextUpEpisodes: '/Shows/NextUp',
    getParentalRatings: '/Localization/ParentalRatings',
    getPublicUsers: '/Users/Public',
    getServerTime: '/GetUtcTime',
    getSessions: '/Sessions',
    getSyncPlayGroups: '/SyncPlay/List',
    getSystemInfo: '/System/Info',
    getUpcomingEpisodes: '/Shows/Upcoming',
    getUsers: '/Users',
    getVirtualFolders: libraryFolders
};

const userCollections = {
    getAlbumArtists: '/Artists/AlbumArtists',
    getArtists: '/Artists',
    getGenres: '/Genres',
    getPeople: '/Persons',
    getStudios: '/Studios'
};

const syncPlayCommands = {
    createSyncPlayGroup: 'New',
    joinSyncPlayGroup: 'Join',
    leaveSyncPlayGroup: 'Leave',
    requestSyncPlayBuffering: 'Buffering',
    requestSyncPlayMovePlaylistItem: 'MovePlaylistItem',
    requestSyncPlayNextItem: 'NextItem',
    requestSyncPlayPause: 'Pause',
    requestSyncPlayPreviousItem: 'PreviousItem',
    requestSyncPlayQueue: 'Queue',
    requestSyncPlayReady: 'Ready',
    requestSyncPlayRemoveFromPlaylist: 'RemoveFromPlaylist',
    requestSyncPlaySeek: 'Seek',
    requestSyncPlaySetIgnoreWait: 'SetIgnoreWait',
    requestSyncPlaySetNewQueue: 'SetNewQueue',
    requestSyncPlaySetPlaylistItem: 'SetPlaylistItem',
    requestSyncPlaySetRepeatMode: 'SetRepeatMode',
    requestSyncPlaySetShuffleMode: 'SetShuffleMode',
    requestSyncPlayUnpause: 'Unpause',
    sendSyncPlayPing: 'Ping'
};

function imagePath(ownerPath: string, type: string, index?: number | null) {
    const path = `${ownerPath}/Images/${segment(type)}`;
    return index == null ? path : `${path}/${segment(index)}`;
}

async function uploadImage(client: ApiClient, path: string, file: File) {
    if (!file?.type.startsWith('image/'))
        throw new Error('An image file is required');
    const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.onabort = () =>
            reject(new DOMException('Aborted', 'AbortError'));
        reader.readAsDataURL(file);
    });
    return client.ajax({
        type: 'POST',
        url: client.getUrl(path),
        data,
        contentType: file.type
    });
}

async function remoteImageRequest(
    client: ApiClient,
    method: string,
    suffix: string,
    options: Record<string, string>
) {
    const { itemId, artist, genre, musicGenre, person, studio, ...query } =
        options;
    const match = [
        ['Artists', artist],
        ['Genres', genre],
        ['MusicGenres', musicGenre],
        ['Persons', person],
        ['Studios', studio]
    ].find(([, name]) => name);
    let id = itemId;
    if (!id && match) {
        const [type, name] = match;
        const item = await client.request('GET', `/${type}/${segment(name)}`, {
            userId: client.getCurrentUserId()
        });
        id = item.Id;
    }
    if (!id) throw new Error('An item is required to select a remote image');
    return client.request(
        method,
        `${itemPath(id)}/RemoteImages${suffix}`,
        query
    );
}

export const requestOperations: Operations = {
    ...bindRoutes(
        reads,
        function (path, query?: Record<string, unknown> | string) {
            return this.request(
                'GET',
                path,
                typeof query === 'string' ? { userId: query } : query
            );
        }
    ),
    ...bindRoutes(
        userCollections,
        function (path, userId: string, query?: Record<string, unknown>) {
            return this.request('GET', path, { ...query, userId });
        }
    ),
    ...bindRoutes(syncPlayCommands, function (operation, body?: unknown) {
        return this.request('POST', `/SyncPlay/${operation}`, undefined, body);
    }),

    getItem(userId, itemId) {
        return this.request('GET', itemPath(itemId), { userId });
    },
    getItems(userId, query) {
        return typeof userId === 'string' || userId == null
            ? this.request('GET', '/Items', { ...query, userId })
            : this.request('GET', '/Items', userId);
    },
    getRootFolder(userId) {
        return this.request('GET', '/Items/Root', { userId });
    },
    getItemCounts(userId) {
        return this.request('GET', '/Items/Counts', { userId });
    },
    getUser(userId) {
        return this.request('GET', userPath(userId));
    },
    getUserViews(query, userId) {
        return this.request('GET', '/UserViews', {
            ...query,
            userId: userId ?? this.getCurrentUserId()
        });
    },
    getLatestItems(query) {
        return this.request('GET', '/Items/Latest', {
            userId: this.getCurrentUserId(),
            ...query
        });
    },
    getResumableItems(userId, query) {
        return this.request('GET', '/UserItems/Resume', { ...query, userId });
    },
    getSeasons(seriesId, query) {
        return this.request(
            'GET',
            `/Shows/${segment(seriesId)}/Seasons`,
            query
        );
    },
    getEpisodes(seriesId, query) {
        return this.request(
            'GET',
            `/Shows/${segment(seriesId)}/Episodes`,
            query
        );
    },
    getThemeMedia(userId, itemId, inheritFromParent) {
        return this.request('GET', `${itemPath(itemId)}/ThemeMedia`, {
            userId,
            inheritFromParent
        });
    },
    getAdditionalVideoParts(userId, itemId) {
        return this.request(
            'GET',
            `/Videos/${segment(itemId)}/AdditionalParts`,
            { userId }
        );
    },
    getAncestorItems(itemId, userId) {
        return this.request('GET', `${itemPath(itemId)}/Ancestors`, { userId });
    },
    getIntros(itemId) {
        return this.request('GET', `${itemPath(itemId)}/Intros`, {
            userId: this.getCurrentUserId()
        });
    },
    getLocalTrailers(userId, itemId) {
        return this.request('GET', `${itemPath(itemId)}/LocalTrailers`, {
            userId
        });
    },
    getSpecialFeatures(userId, itemId) {
        return this.request('GET', `${itemPath(itemId)}/SpecialFeatures`, {
            userId
        });
    },
    getItemImageInfos(itemId) {
        return this.request('GET', `${itemPath(itemId)}/Images`);
    },
    getSimilarItems(itemId, query) {
        return this.request('GET', `${itemPath(itemId)}/Similar`, query);
    },
    getInstantMixFromItem(itemId, query) {
        return this.request('GET', `${itemPath(itemId)}/InstantMix`, query);
    },
    getArtist(name, userId) {
        return this.request('GET', `/Artists/${segment(name)}`, { userId });
    },
    getGenre(name, userId) {
        return this.request('GET', `/Genres/${segment(name)}`, { userId });
    },
    getMusicGenre(name, userId) {
        return this.request('GET', `/MusicGenres/${segment(name)}`, { userId });
    },
    getPerson(name, userId) {
        return this.request('GET', `/Persons/${segment(name)}`, { userId });
    },
    getLiveTvChannel(id, userId) {
        return this.request('GET', tvPath('Channels', id), { userId });
    },
    getLiveTvProgram(id, userId) {
        return this.request('GET', tvPath('Programs', id), { userId });
    },
    getLiveTvPrograms(query = {}) {
        return query.channelIds?.length > 1800
            ? this.request('POST', tvPath('Programs'), undefined, query)
            : this.request('GET', tvPath('Programs'), query);
    },
    getLiveTvTimer(id) {
        return this.request('GET', tvPath('Timers', id));
    },
    getLiveTvSeriesTimer(id) {
        return this.request('GET', tvPath('SeriesTimers', id));
    },
    getRecordingFolders(userId) {
        return this.request('GET', '/LiveTv/Recordings/Folders', { userId });
    },
    cancelLiveTvTimer(id) {
        return this.request('DELETE', tvPath('Timers', id));
    },
    cancelLiveTvSeriesTimer(id) {
        return this.request('DELETE', tvPath('SeriesTimers', id));
    },
    createLiveTvTimer(body) {
        return this.request('POST', tvPath('Timers'), undefined, body);
    },
    createLiveTvSeriesTimer(body) {
        return this.request('POST', tvPath('SeriesTimers'), undefined, body);
    },
    updateLiveTvTimer(body) {
        return this.request('POST', tvPath('Timers', body.Id), undefined, body);
    },
    updateLiveTvSeriesTimer(body) {
        return this.request(
            'POST',
            tvPath('SeriesTimers', body.Id),
            undefined,
            body
        );
    },
    getDirectoryContents(path, query) {
        return this.request('GET', '/Environment/DirectoryContents', {
            ...query,
            path
        });
    },
    getParentPath(path) {
        return this.request(
            'GET',
            '/Environment/ParentPath',
            { path },
            undefined,
            'text'
        );
    },
    getNamedConfiguration(name) {
        return this.request('GET', `/System/Configuration/${segment(name)}`);
    },
    updateNamedConfiguration(name, body) {
        return this.request(
            'POST',
            `/System/Configuration/${segment(name)}`,
            undefined,
            body
        );
    },
    getDisplayPreferences(id, userId, client) {
        return this.request('GET', `/DisplayPreferences/${segment(id)}`, {
            userId,
            client
        });
    },
    updateDisplayPreferences(id, body, userId, client) {
        return this.request(
            'POST',
            `/DisplayPreferences/${segment(id)}`,
            { userId, client },
            body
        );
    },
    refreshItem(itemId, query) {
        return this.request('POST', `${itemPath(itemId)}/Refresh`, query);
    },
    updateItem(body) {
        if (!body.Id) throw new Error('An item ID is required');
        return this.request('POST', itemPath(body.Id), undefined, body);
    },
    deleteItem(itemId) {
        return this.request('DELETE', itemPath(itemId));
    },
    deleteDevice(id) {
        return this.request('DELETE', '/Devices', { id });
    },
    deleteUser(userId) {
        return this.request('DELETE', userPath(userId));
    },
    updateUser(body) {
        return this.request('POST', '/Users', { userId: body.Id }, body);
    },
    updateUserConfiguration(userId, body) {
        return this.request('POST', '/Users/Configuration', { userId }, body);
    },
    updateUserPolicy(userId, body) {
        return this.request(
            'POST',
            `${userPath(userId)}/Policy`,
            undefined,
            body
        );
    },
    resetUserPassword(userId) {
        return this.request(
            'POST',
            '/Users/Password',
            { userId },
            { ResetPassword: true }
        );
    },
    updateUserPassword(userId, currentPassword, newPassword) {
        return this.request(
            'POST',
            '/Users/Password',
            { userId },
            { CurrentPw: currentPassword || '', NewPw: newPassword }
        );
    },
    markPlayed(userId, itemId, datePlayed) {
        return this.request('POST', `/UserPlayedItems/${segment(itemId)}`, {
            userId,
            datePlayed: datePlayed?.toISOString()
        });
    },
    markUnplayed(userId, itemId) {
        return this.request('DELETE', `/UserPlayedItems/${segment(itemId)}`, {
            userId
        });
    },
    updateFavoriteStatus(userId, itemId, isFavorite) {
        return this.request(
            isFavorite ? 'POST' : 'DELETE',
            `/UserFavoriteItems/${segment(itemId)}`,
            { userId }
        );
    },
    deleteItemImage(id, type, index) {
        return this.request('DELETE', imagePath(itemPath(id), type, index));
    },
    deleteUserImage(id, type, index) {
        return this.request('DELETE', imagePath(userPath(id), type, index));
    },
    uploadItemImage(id, type, file) {
        return uploadImage(this, imagePath(itemPath(id), type), file);
    },
    uploadUserImage(id, type, file) {
        return uploadImage(this, imagePath(userPath(id), type), file);
    },
    updateItemImageIndex(id, type, index, newIndex) {
        return this.request(
            'POST',
            `${imagePath(itemPath(id), type, index)}/Index`,
            { newIndex }
        );
    },
    getAvailableRemoteImages(options) {
        return remoteImageRequest(this, 'GET', '', options);
    },
    getRemoteImageProviders(options) {
        return remoteImageRequest(this, 'GET', '/Providers', options);
    },
    downloadRemoteImage(options) {
        return remoteImageRequest(this, 'POST', '/Download', options);
    },
    addVirtualFolder(name, collectionType, refreshLibrary, libraryOptions) {
        return this.request(
            'POST',
            libraryFolders,
            { name, collectionType, refreshLibrary: !!refreshLibrary },
            { LibraryOptions: libraryOptions }
        );
    },
    removeVirtualFolder(name, refreshLibrary) {
        return this.request('DELETE', libraryFolders, {
            name,
            refreshLibrary: !!refreshLibrary
        });
    },
    renameVirtualFolder(name, newName, refreshLibrary) {
        return this.request('POST', `${libraryFolders}/Name`, {
            name,
            newName,
            refreshLibrary: !!refreshLibrary
        });
    },
    addMediaPath(name, path, networkPath, refreshLibrary) {
        return this.request(
            'POST',
            `${libraryFolders}/Paths`,
            { refreshLibrary: !!refreshLibrary },
            {
                Name: name,
                PathInfo: { Path: path, NetworkPath: networkPath || undefined }
            }
        );
    },
    removeMediaPath(name, path, refreshLibrary) {
        return this.request('DELETE', `${libraryFolders}/Paths`, {
            name,
            path,
            refreshLibrary: !!refreshLibrary
        });
    },
    updateMediaPath(name, pathInfo) {
        return this.request(
            'POST',
            `${libraryFolders}/Paths/Update`,
            undefined,
            { Name: name, PathInfo: pathInfo }
        );
    },
    updateVirtualFolderOptions(id, libraryOptions) {
        return this.request(
            'POST',
            `${libraryFolders}/LibraryOptions`,
            undefined,
            { Id: id, LibraryOptions: libraryOptions }
        );
    },
    cancelPackageInstallation(id) {
        return this.request('DELETE', `/Packages/Installing/${segment(id)}`);
    },
    restartServer() {
        return this.request('POST', '/System/Restart');
    },
    startScheduledTask(id) {
        return this.request('POST', `/ScheduledTasks/Running/${segment(id)}`);
    },
    reportCapabilities(body) {
        return this.request(
            'POST',
            '/Sessions/Capabilities/Full',
            undefined,
            body
        );
    },
    reportPlaybackStart(body) {
        return this.request('POST', '/Sessions/Playing', undefined, body);
    },
    reportPlaybackProgress(body) {
        return this.request(
            'POST',
            '/Sessions/Playing/Progress',
            undefined,
            body
        );
    },
    reportPlaybackStopped(body) {
        return this.request(
            'POST',
            '/Sessions/Playing/Stopped',
            undefined,
            body
        );
    },
    sendCommand(id, body) {
        return this.request(
            'POST',
            `/Sessions/${segment(id)}/Command`,
            undefined,
            body
        );
    },
    sendMessageCommand(id, body) {
        return this.request(
            'POST',
            `/Sessions/${segment(id)}/Message`,
            undefined,
            body
        );
    },
    sendPlayCommand(id, query) {
        return this.request('POST', `/Sessions/${segment(id)}/Playing`, query);
    },
    sendPlayStateCommand(id, command, query) {
        return this.request(
            'POST',
            `/Sessions/${segment(id)}/Playing/${segment(command)}`,
            query
        );
    }
};
