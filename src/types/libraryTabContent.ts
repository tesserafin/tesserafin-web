import type { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import type { CollectionType } from 'lib/tesserafin-sdk/generated/models/collection-type';
import type { LibraryTab } from './libraryTab';
import type { SectionType } from './sections';

export interface SectionsView {
    suggestionSections?: SectionType[];
    favoriteSections?: SectionType[];
    programSections?: SectionType[];
    isMovieRecommendations?: boolean;
    isLiveTvUpcomingRecordings?: boolean;
}

export interface LibraryTabContent {
    viewType: LibraryTab;
    itemType?: BaseItemKind[];
    collectionType?: CollectionType | null;
    sectionsView?: SectionsView;
    isPaginationEnabled?: boolean;
    isBtnPlayAllEnabled?: boolean;
    isBtnQueueEnabled?: boolean;
    isBtnShuffleEnabled?: boolean;
    isBtnSortEnabled?: boolean;
    isBtnFilterEnabled?: boolean;
    isBtnNewCollectionEnabled?: boolean;
    isBtnNewPlaylistEnabled?: boolean;
    isBtnGridListEnabled?: boolean;
    isAlphabetPickerEnabled?: boolean;
    noItemsMessage?: string;
}
