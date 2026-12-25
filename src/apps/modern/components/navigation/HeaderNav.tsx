import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import React, { type FC, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Destination } from 'components/navigation/destinations';
import { NavItem } from 'components/navigation/NavItem';
import { useFirstLine } from 'hooks/useFirstLine';
import globalize from 'lib/globalize';
import { usePresentation } from 'ui';

import { isNameWritten } from './isNameWritten';
import { useDestinations } from './useDestinations';
import { Icon } from 'ui/components/Icon/Icon';

const linkProps = ({ to, href }: Destination) =>
    to
        ? { component: Link, to }
        : {
              component: 'a',
              href,
              target: '_blank',
              rel: 'noopener noreferrer'
          };

/** The destinations in the header: as many as it has room for, and the others behind « More ». */
export const HeaderNav: FC = () => {
    const { navigation } = usePresentation();
    const destinations = useDestinations().flatMap(
        (section) => section.destinations
    );
    const { ref, count } = useFirstLine(destinations.length);
    const others = destinations.slice(count);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const close = () => setAnchor(null);

    return (
        <nav
            data-rf-slot='nav'
            data-rf-nav='header'
            aria-label={globalize.translate('HeaderNavigation')}
        >
            <div ref={ref} className='rf-nav-line'>
                {destinations.map(({ id, current, ...destination }, index) => (
                    <NavItem
                        key={id}
                        {...destination}
                        current={current && index < count}
                        inert={index >= count}
                        tip={
                            isNameWritten(navigation, current)
                                ? undefined
                                : 'bottom'
                        }
                    />
                ))}
            </div>
            {others.length > 0 && (
                <>
                    <NavItem
                        name={globalize.translate('ButtonMore')}
                        icon={<Icon name='more_horiz' />}
                        current={others.some(({ current }) => current)}
                        aria-haspopup='menu'
                        aria-expanded={Boolean(anchor)}
                        onClick={(event) => setAnchor(event.currentTarget)}
                    />
                    <Menu
                        anchorEl={anchor}
                        open={Boolean(anchor)}
                        onClose={close}
                    >
                        {others.map((destination) => (
                            <MenuItem
                                key={destination.id}
                                {...linkProps(destination)}
                                selected={destination.current}
                                onClick={close}
                            >
                                <ListItemIcon>{destination.icon}</ListItemIcon>
                                <ListItemText>{destination.name}</ListItemText>
                            </MenuItem>
                        ))}
                    </Menu>
                </>
            )}
        </nav>
    );
};

export default HeaderNav;
