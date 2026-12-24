import React, { type FC } from 'react';

import globalize from 'lib/globalize';
import { EmptyState, SectionTitle } from 'ui';

import type { DetailItem } from '../adapters/itemDetailsApi';
import ItemCollectionGrid from './ItemCollectionGrid';

const COLLECTION_GROUPS: { key: string; type?: string; mediaType?: string }[] =
    [
        { key: 'Movies', type: 'Movie' },
        { key: 'Series', type: 'Series' },
        { key: 'Episodes', type: 'Episode' },
        { key: 'HeaderVideos', mediaType: 'Video' },
        { key: 'Albums', type: 'MusicAlbum' },
        { key: 'Books', type: 'Book' },
        { key: 'Collections', type: 'BoxSet' }
    ];

/** The children of a collection, by type. What fits no group goes under "Other Items". */
const CollectionGroups: FC<{ items: DetailItem[] }> = ({ items }) => {
    if (!items.length) {
        return (
            <EmptyState
                title={globalize.translate('Items')}
                description={globalize.translate('MessageNoItemsAvailable')}
            />
        );
    }

    let rest = items;
    const groups: { key: string; items: DetailItem[] }[] = [];

    for (const group of COLLECTION_GROUPS) {
        const matched = rest.filter(
            (entry) =>
                (group.mediaType && entry.MediaType === group.mediaType) ||
                entry.Type === group.type
        );
        rest = rest.filter((entry) => !matched.includes(entry));
        if (matched.length) groups.push({ key: group.key, items: matched });
    }

    if (rest.length) groups.push({ key: 'HeaderOtherItems', items: rest });

    return (
        <>
            {groups.map((group) => (
                <div key={group.key}>
                    <SectionTitle data-detail-heading='collectionItems'>
                        {globalize.translate(group.key)}
                    </SectionTitle>
                    <ItemCollectionGrid
                        items={group.items}
                        aspect={group.key === 'Albums' ? 'square' : 'poster'}
                    />
                </div>
            ))}
        </>
    );
};

export default CollectionGroups;
