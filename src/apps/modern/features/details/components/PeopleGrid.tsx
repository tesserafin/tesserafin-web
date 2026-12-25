import React, { type FC } from 'react';

import { MediaCard, MediaGrid } from 'ui';

import type { ItemDetailsRecipe } from 'themes/platform/contract';

import { type DetailItem, scaledImageUrl } from '../adapters/itemDetailsApi';

interface PeopleGridProps {
    people: DetailItem[];
    serverId?: string;
    /** `presentation.page.itemDetails.people`. */
    layout?: ItemDetailsRecipe['people'];
}

/** An item names the picture of its people itself: there is nothing more to ask. */
const portraitUrl = (person: DetailItem, serverId?: string) =>
    person.Id && person.PrimaryImageTag
        ? scaledImageUrl(
              { ...person, ServerId: serverId },
              {
                  type: 'Primary',
                  tag: person.PrimaryImageTag as string,
                  maxWidth: 300
              }
          )
        : undefined;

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
                    imageUrl={portraitUrl(person, serverId)}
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
