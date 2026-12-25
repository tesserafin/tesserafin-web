import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC } from 'react';
import { useLocation } from 'react-router-dom';

import { appRouter, PUBLIC_PATHS } from 'components/router/appRouter';
import BaseToolbar from 'components/toolbar/AppToolbar';
import { HeaderActionTooltip } from 'components/toolbar/HeaderActionButton';
import HeaderTooltip from 'components/toolbar/HeaderTooltip';
import ServerButton from 'components/toolbar/ServerButton';
import { effectiveHeader } from 'themes/platform/headerRecipe';
import { usePresentation } from 'ui/presentation/PresentationContext';

import RemotePlayButton from './RemotePlayButton';
import SearchButton from './SearchButton';
import { HeaderNav } from '../navigation/HeaderNav';

interface AppToolbarProps {
    isMenuAvailable: boolean;
    isMenuOpen: boolean;
    onMenuButtonClick: () => void;
    /** Whether the destinations are here, and not in a column or a menu. */
    isNavigationInHeader: boolean;
}

const AppToolbar: FC<AppToolbarProps> = ({
    isMenuAvailable,
    isMenuOpen,
    onMenuButtonClick,
    isNavigationInHeader
}) => {
    const location = useLocation();
    const { header } = usePresentation();
    const compact = !useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const { layout, labels } = effectiveHeader(header, {
        compact,
        lead: false
    });
    const labelled = labels === 'iconsAndLabels';

    // The video osd does not show the standard toolbar
    if (location.pathname === '/video') return null;

    // Only show the back button in apps when appropriate
    const isBackButtonAvailable =
        window.NativeShell && appRouter.canGoBack(location.pathname);

    // Check if the current path is a public path to hide user content
    const isPublicPath = PUBLIC_PATHS.includes(location.pathname);

    const destinations = isNavigationInHeader && <HeaderNav />;
    const centered = layout === 'centered' && isNavigationInHeader;

    return (
        <BaseToolbar
            buttons={
                !isPublicPath && (
                    <HeaderActionTooltip.Provider value={HeaderTooltip}>
                        <RemotePlayButton labelled={labelled} />
                        <SearchButton
                            labelled={labelled}
                            embedded={!compact && header.search === 'field'}
                        />
                    </HeaderActionTooltip.Provider>
                )
            }
            isDrawerAvailable={isMenuAvailable}
            isDrawerOpen={isMenuOpen}
            onDrawerButtonClick={onMenuButtonClick}
            isBackButtonAvailable={isBackButtonAvailable}
            isUserMenuAvailable={!isPublicPath}
            className='padded-left padded-right'
            layout={centered ? 'centered' : undefined}
            center={centered ? destinations : undefined}
        >
            <ServerButton brand={header.brand} />
            {!centered && destinations}
        </BaseToolbar>
    );
};

export default AppToolbar;
