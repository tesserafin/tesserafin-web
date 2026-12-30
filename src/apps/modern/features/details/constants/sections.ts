/**
 * What the Item Details page is made of, as its `data-detail-*` attributes name it. The tests read
 * them. A theme does not: it knows the families of sections of its recipe only.
 */

export type DetailSectionName =
    | 'nameContainer'
    | 'itemMiscInfo-primary'
    | 'itemMiscInfo-secondary'
    | 'mainDetailButtons'
    | 'trackSelections'
    | 'recordingFields'
    | 'tagline'
    | 'overview'
    | 'itemBirthday'
    | 'itemBirthLocation'
    | 'itemDeathDate'
    | 'seriesAirTime'
    | 'itemTags'
    | 'itemExternalLinks'
    | 'itemDetailsGroup'
    | 'seriesTimerScheduleSection'
    | 'collectionItems'
    | 'nextUpSection'
    | 'sagaSection'
    | 'programGuideSection'
    | 'listChildrenCollapsible'
    | 'childrenCollapsible'
    | 'additionalPartsCollapsible'
    | 'moreFromSeasonSection'
    | 'lyricsSection'
    | 'moreFromArtistSection'
    | 'castCollapsible'
    | 'guestCastCollapsible'
    | 'seriesScheduleSection'
    | 'specialsCollapsible'
    | 'musicVideosCollapsible'
    | 'scenesCollapsible'
    | 'collectionsCollapsible'
    | 'similarCollapsible';

/**
 * The grid column of a section: beside the poster, or across the page. The composition decides it at
 * each render (`utils/itemDetailsRecipe.ts`). It has nothing to do with the recipe's `hero`, which is
 * how the artwork is laid out.
 */
export type DetailSectionColumn = 'hero' | 'full';

export type DetailActionName =
    | 'btnPlay'
    | 'btnReplay'
    | 'btnInstantMix'
    | 'btnShuffle'
    | 'btnPlayTrailer'
    | 'btnCancelTimer'
    | 'btnCancelSeriesTimer'
    | 'btnDownload'
    | 'btnPlaystate'
    | 'btnUserRating'
    | 'btnWatchlist'
    | 'btnRestoreResume'
    | 'btnIdentify'
    | 'btnSplitVersions'
    | 'btnContentPacks'
    | 'btnMoreCommands';

export type DetailSelectorName =
    | 'selectSource'
    | 'selectVideo'
    | 'selectAudio'
    | 'selectSubtitles';
