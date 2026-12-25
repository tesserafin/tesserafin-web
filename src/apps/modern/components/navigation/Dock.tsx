import React, { type FC } from 'react';

import { NavItem } from 'components/navigation/NavItem';
import { useFirstLine } from 'hooks/useFirstLine';
import globalize from 'lib/globalize';

import { useDestinations } from './useDestinations';
import { Icon } from 'ui/components/Icon/Icon';

interface DockProps {
    isMenuOpen: boolean;
    onMenuButtonClick: () => void;
}

/**
 * The destinations at the bottom of a narrow window, under the thumb: the first one, the libraries,
 * and the others as long as there is room. « More » opens the menu, which has them all.
 */
export const Dock: FC<DockProps> = ({ isMenuOpen, onMenuButtonClick }) => {
    const sections = useDestinations();
    const libraries = sections.find(({ id }) => id === 'libraries');
    const [first, ...others] = sections
        .filter((section) => section !== libraries)
        .flatMap(({ destinations }) => destinations);
    const destinations = [first, ...(libraries?.destinations ?? []), ...others];
    const { ref, count } = useFirstLine(destinations.length);

    return (
        <nav
            data-rf-slot='nav'
            data-rf-nav='dock'
            aria-label={globalize.translate('HeaderNavigation')}
        >
            <div ref={ref} className='rf-nav-line'>
                {destinations.map(({ id, current, ...destination }, index) => (
                    <NavItem
                        key={id}
                        {...destination}
                        current={current && index < count}
                        inert={index >= count}
                    />
                ))}
            </div>
            <NavItem
                name={globalize.translate('ButtonMore')}
                icon={<Icon name='more_horiz' />}
                current={destinations
                    .slice(count)
                    .some(({ current }) => current)}
                aria-haspopup='dialog'
                aria-expanded={isMenuOpen}
                onClick={onMenuButtonClick}
            />
        </nav>
    );
};

export default Dock;
