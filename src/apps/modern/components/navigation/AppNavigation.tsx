import React, { type FC } from 'react';

import NavMenu, { type NavMenuProps } from 'components/navigation/NavMenu';
import NavSections from 'components/navigation/NavSections';
import SideNav from 'components/navigation/SideNav';
import { usePresentation } from 'ui';

import { isNameWritten } from './isNameWritten';
import { useDestinations } from './useDestinations';

/** The destinations in a column beside the page. */
export const AppSideNav: FC<{ top: number }> = ({ top }) => {
    const { navigation } = usePresentation();
    const tip = navigation.side === 'end' ? 'left' : 'right';

    return (
        <SideNav kind='side' top={top}>
            <NavSections
                sections={useDestinations()}
                itemProps={({ current }) => ({
                    tip: isNameWritten(navigation, current) ? undefined : tip
                })}
            />
        </SideNav>
    );
};

/** The destinations in front of the page, in a narrow window. */
export const AppNavMenu: FC<NavMenuProps> = (props) => (
    <NavMenu {...props}>
        <NavSections sections={useDestinations()} />
    </NavMenu>
);
