import React, { type FC, useId } from 'react';

import type { Destination, DestinationSection } from './destinations';
import { NavItem, type NavItemProps } from './NavItem';
import { Icon } from 'ui/components/Icon/Icon';

/** Places kept together, shown when one asks for them or is in one of them. */
const NavGroup: FC<{ destination: Destination }> = ({
    destination: { name, icon, within = [] }
}) => (
    <details
        data-rf-slot='nav-group'
        open={within.some(({ current }) => current)}
    >
        <summary data-rf-slot='nav-item'>
            <span data-rf-slot='nav-icon' aria-hidden='true'>
                {icon}
            </span>
            <span data-rf-slot='nav-name'>{name}</span>
            <Icon name='expand_more' />
        </summary>
        {within.map(({ id, ...destination }) => (
            <NavItem key={id} {...destination} />
        ))}
    </details>
);

interface NavSectionsProps {
    sections: DestinationSection[];
    /** What the item of a place needs beside the place itself. */
    itemProps?: (destination: Destination) => Partial<NavItemProps>;
}

/** Every destination, by section: what a column and a menu hold. */
export const NavSections: FC<NavSectionsProps> = ({ sections, itemProps }) => {
    const prefix = useId();

    return sections.map(({ id, name, destinations }) => {
        const nameId = name ? prefix + id : undefined;
        return (
            // biome-ignore lint/a11y/useSemanticElements: a fieldset is for the fields of a form.
            <div
                key={id}
                data-rf-slot='nav-section'
                role='group'
                aria-labelledby={nameId}
            >
                {name && (
                    <p id={nameId} data-rf-slot='title' data-rf-title='group'>
                        {name}
                    </p>
                )}
                {destinations.map((destination) => {
                    if (destination.within) {
                        return (
                            <NavGroup
                                key={destination.id}
                                destination={destination}
                            />
                        );
                    }
                    const { id: key, ...place } = destination;
                    return (
                        <NavItem
                            key={key}
                            {...place}
                            {...itemProps?.(destination)}
                        />
                    );
                })}
            </div>
        );
    });
};

export default NavSections;
