import { CollectionType } from 'lib/tesserafin-sdk/generated/models/collection-type';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import React, { FC } from 'react';
import { Icon } from 'ui/components/Icon/Icon';

interface LibraryIconProps {
    item: BaseItemDto;
}

const LibraryIcon: FC<LibraryIconProps> = ({ item }) => {
    switch (item.CollectionType) {
        case CollectionType.Movies:
            return <Icon name='movie' />;
        case CollectionType.Music:
            return <Icon name='music_note' />;
        case CollectionType.Homevideos:
        case CollectionType.Photos:
            return <Icon name='photo' />;
        case CollectionType.Livetv:
            return <Icon name='live_tv' />;
        case CollectionType.Tvshows:
            return <Icon name='tv' />;
        case CollectionType.Trailers:
            return <Icon name='theaters' />;
        case CollectionType.Musicvideos:
            return <Icon name='music_video' />;
        case CollectionType.Books:
            return <Icon name='book' />;
        case CollectionType.Boxsets:
            return <Icon name='video_library' />;
        case CollectionType.Playlists:
            return <Icon name='queue' />;
        case undefined:
            return <Icon name='quiz' />;
        default:
            return <Icon name='folder' />;
    }
};

export default LibraryIcon;
