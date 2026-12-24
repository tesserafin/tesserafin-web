import React, { type FC } from 'react';

import globalize from 'lib/globalize';
import { MediaCard, MediaGrid, type MediaCardImageAspect } from 'ui';
import { getWatchState } from 'utils/watchState';

import type { DetailItem } from '../adapters/itemDetailsApi';
import { scaledImageUrl } from '../adapters/itemDetailsApi';

interface ItemCollectionGridProps {
    items: DetailItem[];
    aspect?: MediaCardImageAspect;
    /** Accessible name when the enclosing section's heading is suppressed. */
    label?: string;
}

const primaryImageUrl = (item: DetailItem): string | undefined => {
    const tags = (item.ImageTags ?? {}) as Record<string, string>;
    if (!item.Id || !tags.Primary) return undefined;
    return scaledImageUrl(item, {
        type: 'Primary',
        tag: tags.Primary,
        maxWidth: 400
    });
};

const itemHref = (item: DetailItem): string =>
    `#/details?id=${item.Id ?? ''}&serverId=${item.ServerId ?? ''}`;

/** A grid of items, in the order the server gave them. */
const ItemCollectionGrid: FC<ItemCollectionGridProps> = ({
    items,
    aspect = 'poster',
    label
}) => (
    <MediaGrid
        context='episodes'
        aria-label={label}
        minItemWidth={aspect === 'backdrop' ? '260px' : undefined}
    >
        {items.map((item) => (
            <MediaCard
                key={item.Id ?? item.Name}
                title={item.Name ?? ''}
                subtitle={
                    item.ProductionYear
                        ? String(item.ProductionYear)
                        : undefined
                }
                imageUrl={primaryImageUrl(item)}
                imageAspect={aspect}
                {...getWatchState(
                    item.UserData as Parameters<typeof getWatchState>[0]
                )}
                playedLabel={globalize.translate('Watched')}
                href={itemHref(item)}
                className='itemDetailsCard'
            />
        ))}
    </MediaGrid>
);

export default ItemCollectionGrid;
