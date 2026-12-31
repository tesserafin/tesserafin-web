import visuallyHidden from '@mui/utils/visuallyHidden';
import React, { type FC } from 'react';

import viewsByKind from 'apps/modern/features/libraries/constants/views';
import Page from 'components/Page';
import useCurrentTab from 'hooks/useCurrentTab';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { BaseItemKind, CollectionType } from 'lib/tesserafin-sdk';

import PageTabContent from './PageTabContent';

interface LibraryPageProps {
    type: CollectionType;
}

const PAGE_IDS: Record<CollectionType, string> = {
    [CollectionType.Books]: 'booksPage',
    [CollectionType.Boxsets]: 'boxsetsPage',
    [CollectionType.Folders]: 'foldersPage', // unused
    [CollectionType.Homevideos]: 'homevideos',
    [CollectionType.Livetv]: 'liveTvPage',
    [CollectionType.Movies]: 'moviesPage',
    [CollectionType.Music]: 'musicPage',
    [CollectionType.Musicvideos]: 'musicvideos',
    [CollectionType.Photos]: 'photosPage', // unused
    [CollectionType.Playlists]: 'playlistsPage',
    [CollectionType.Trailers]: 'trailersPage', // unused
    [CollectionType.Tvshows]: 'tvshowsPage',
    [CollectionType.Unknown]: 'mixed'
};

const PAGE_BACKDROPS: Partial<Record<CollectionType, BaseItemKind[]>> = {
    [CollectionType.Boxsets]: [BaseItemKind.BoxSet],
    [CollectionType.Homevideos]: [BaseItemKind.Video, BaseItemKind.Photo],
    [CollectionType.Movies]: [BaseItemKind.Movie],
    [CollectionType.Music]: [BaseItemKind.MusicArtist],
    [CollectionType.Musicvideos]: [BaseItemKind.MusicVideo],
    [CollectionType.Tvshows]: [BaseItemKind.Series],
    [CollectionType.Unknown]: [BaseItemKind.Movie, BaseItemKind.Series]
};

const LibraryPage: FC<LibraryPageProps> = ({ type }) => {
    const { libraryId, activeTab } = useCurrentTab();
    const currentTab = viewsByKind[type][activeTab];
    const isLiveTv = type === CollectionType.Livetv;
    const { data: library } = useItem(
        isLiveTv ? undefined : (libraryId ?? undefined)
    );
    const name = isLiveTv ? globalize.translate('LiveTV') : library?.Name;

    return (
        <Page
            id={PAGE_IDS[type]}
            title={name ?? undefined}
            className={'libraryPage pageWithAbsoluteTabs withTabs'}
            backDropType={PAGE_BACKDROPS[type]}
        >
            {/* On the screen the menu tells where one is; it says "Albums", not of which library. */}
            {name && <h1 style={visuallyHidden}>{name}</h1>}
            <PageTabContent
                key={`${currentTab.viewType}-${libraryId}`}
                currentTab={currentTab}
                parentId={libraryId}
            />
        </Page>
    );
};

export default LibraryPage;
