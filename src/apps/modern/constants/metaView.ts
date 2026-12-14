import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';

/**
 * Views in the web app that we treat as UserViews.
 */
export const MetaView: Record<string, BaseItemDto> = {
    Favorites: {
        Id: 'favorites',
        Name: 'Favorites'
    }
};
