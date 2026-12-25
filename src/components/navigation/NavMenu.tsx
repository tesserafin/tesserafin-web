import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import React, { type FC, type MouseEvent, type PropsWithChildren } from 'react';

import ServerButton from 'components/toolbar/ServerButton';
import globalize from 'lib/globalize';
import browser from 'scripts/browser';

export interface NavMenuProps {
    /** Where its button is. */
    anchor?: 'left' | 'right';
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
}

/** The whole navigation of a narrow window, in front of the page. */
export const NavMenu: FC<PropsWithChildren<NavMenuProps>> = ({
    anchor = 'left',
    open,
    onOpen,
    onClose,
    children
}) => (
    <SwipeableDrawer
        anchor={anchor}
        open={open}
        onOpen={onOpen}
        onClose={onClose}
        // On iOS, a swipe from the edge goes back.
        disableDiscovery={browser.iOS}
        // Opens faster on a phone.
        ModalProps={{ keepMounted: true }}
        slotProps={{ paper: { 'data-rf-slot': 'dialog' } }}
    >
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: only listens to the links inside. */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: a link followed with a key is clicked. */}
        <nav
            data-rf-slot='nav'
            data-rf-nav='menu'
            aria-label={globalize.translate('HeaderNavigation')}
            onClick={({ target }: MouseEvent) => {
                if ((target as Element).closest('a')) onClose();
            }}
        >
            <ServerButton />
            {children}
        </nav>
    </SwipeableDrawer>
);

export default NavMenu;
