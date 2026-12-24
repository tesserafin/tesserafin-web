import React, { type FC } from 'react';

import type { MediaCardImageAspect } from 'ui';

import type { DetailItem } from '../adapters/itemDetailsApi';
import type { DetailSectionName } from '../constants/sections';
import DetailSection from './DetailSection';
import ItemCollectionGrid from './ItemCollectionGrid';

interface ItemsSectionProps {
    name: DetailSectionName;
    heading: string;
    items: DetailItem[];
    aspect?: MediaCardImageAspect;
}

/** A section made of a grid of items. Without items, there is no section. */
const ItemsSection: FC<ItemsSectionProps> = ({
    name,
    heading,
    items,
    aspect
}) =>
    items.length ? (
        <DetailSection name={name} heading={heading}>
            <ItemCollectionGrid items={items} aspect={aspect} />
        </DetailSection>
    ) : null;

export default ItemsSection;
