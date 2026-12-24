import React, { type FC } from 'react';

import { MediaCard, MediaGrid } from 'ui';

import type { ItemDetailsRecipe } from 'themes/platform/contract';

import type { DetailItem } from '../adapters/itemDetailsApi';

interface PeopleGridProps {
    people: DetailItem[];
    serverId?: string;
    /** `presentation.page.itemDetails.people`. */
    layout?: ItemDetailsRecipe['people'];
}

/** Up to two initials, by code point — a portrait with no picture still names its person. */
const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join('')
        .toUpperCase();

/**
 * The cast, or the guest cast, each person with their role.
 *
 * `cards` are poster cards, `portraits` round head-shots with the initials in place of a missing
 * picture. The people, their order, names, roles and links are the same in both.
 */
const PeopleGrid: FC<PeopleGridProps> = ({
    people,
    serverId,
    layout = 'cards'
}) => (
    <div className='rf-item-details__people' data-rf-people={layout}>
        <MediaGrid
            context='people'
            minItemWidth={layout === 'portraits' ? '7.5rem' : undefined}
        >
            {people.map((person) => (
                <MediaCard
                    key={person.Id ?? person.Name}
                    title={person.Name ?? ''}
                    subtitle={(person.Role as string) ?? undefined}
                    imageAspect={layout === 'portraits' ? 'square' : 'poster'}
                    placeholderIcon={
                        layout === 'portraits' ? (
                            <span className='rf-item-details__initials'>
                                {initials(person.Name ?? '')}
                            </span>
                        ) : undefined
                    }
                    href={`#/details?id=${person.Id ?? ''}&serverId=${serverId ?? ''}`}
                    className='itemDetailsPersonCard'
                />
            ))}
        </MediaGrid>
    </div>
);

export default PeopleGrid;
