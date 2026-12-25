import { CollectionType, ItemSortBy } from 'lib/tesserafin-sdk';
import React, { FC, useCallback } from 'react';
import Button from 'ui/components/Button/Button';

import { useLibrary } from 'apps/modern/features/libraries/hooks/useLibrary';
import { playbackManager } from 'components/playback/playbackmanager';
import globalize from 'lib/globalize';
import { getFiltersQuery } from 'utils/items';
import { LibraryViewSettings } from 'types/library';
import { LibraryTab } from 'types/libraryTab';
import type { ItemDto } from 'types/base/models/item-dto';
import { Icon } from 'ui/components/Icon/Icon';

interface ShuffleButtonProps {
    item: ItemDto | undefined;
    items: ItemDto[];
    viewType: LibraryTab;
    collectionType: CollectionType | undefined;
    hasFilters: boolean;
    isTextVisible: boolean;
    libraryViewSettings: LibraryViewSettings;
}

const ShuffleButton: FC<ShuffleButtonProps> = ({
    item,
    items,
    viewType,
    collectionType,
    hasFilters,
    isTextVisible,
    libraryViewSettings
}) => {
    const { itemsResult } = useLibrary();
    const isPending = itemsResult?.isPending ?? true;
    const totalRecordCount = itemsResult?.data?.TotalRecordCount ?? 0;

    const shuffle = useCallback(() => {
        // For the Homevideos library Videos tab, pass items directly to playback since
        // the playback manager hardcodes MediaTypes: 'Photo' for the Homevideos library
        // which would exclude videos from the queue
        if (
            item &&
            !hasFilters &&
            !(
                viewType === LibraryTab.Videos &&
                collectionType === CollectionType.Homevideos
            )
        ) {
            playbackManager.shuffle(item);
        } else {
            playbackManager
                .play({
                    items,
                    autoplay: true,
                    queryOptions: {
                        ParentId: item?.Id ?? undefined,
                        ...getFiltersQuery(viewType, libraryViewSettings),
                        SortBy: [ItemSortBy.Random]
                    }
                })
                .catch((err) => {
                    console.error('[ShuffleButton] failed to play', err);
                });
        }
    }, [
        collectionType,
        hasFilters,
        item,
        items,
        libraryViewSettings,
        viewType
    ]);

    return (
        <Button
            variant='outlined'
            title={globalize.translate('Shuffle')}
            startIcon={isTextVisible ? <Icon name='shuffle' /> : undefined}
            onClick={shuffle}
            disabled={isPending || totalRecordCount <= 1}
        >
            {isTextVisible ? (
                globalize.translate('Shuffle')
            ) : (
                <Icon name='shuffle' />
            )}
        </Button>
    );
};

export default ShuffleButton;
