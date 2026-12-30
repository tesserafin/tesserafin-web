import React, { type FC } from 'react';

import globalize from 'lib/globalize';
import { MediaCard, MediaGrid, type MediaCardImageAspect } from 'ui';
import { getWatchState } from 'utils/watchState';

import type { DetailItem } from '../adapters/itemDetailsApi';
import { itemHref, primaryImageUrl } from '../utils/links';

interface ItemCollectionGridProps {
    items: DetailItem[];
    aspect?: MediaCardImageAspect;
    /** The item of the page, when it is one of them: its card says so. */
    currentId?: string;
    /** Accessible name when the enclosing section's heading is suppressed. */
    label?: string;
}

/** A grid of items, in the order the server gave them. */
const ItemCollectionGrid: FC<ItemCollectionGridProps> = ({
    items,
    aspect = 'poster',
    currentId,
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
                    [
                        item.ProductionYear,
                        currentId &&
                            item.Id === currentId &&
                            globalize.translate('SagaThisFilm')
                    ]
                        .filter(Boolean)
                        .join(' · ') || undefined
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
