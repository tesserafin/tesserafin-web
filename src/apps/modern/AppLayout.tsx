import React, { StrictMode, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Outlet, useLocation } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import OffsetAppBar from 'components/OffsetAppBar';
import { useApi } from 'hooks/useApi';
import { PUBLIC_PATHS } from 'components/router/appRouter';
import { useHeaderLead } from 'components/toolbar/headerLead';
import { effectiveHeader } from 'themes/platform/headerRecipe';
import { usePresentation } from 'ui';

import AppToolbar from './components/AppToolbar';
import { AppNavMenu, AppSideNav } from './components/navigation/AppNavigation';
import { Dock } from './components/navigation/Dock';
import { useTvAutoFocus } from './hooks/useTvAutoFocus';
import LibraryToolbar from './features/libraries/components/LibraryToolbar';
import { LibraryProvider } from './features/libraries/hooks/useLibrary';
import { isLibraryPath } from './features/libraries/utils/path';

import './AppOverrides.scss';
import './surfaceMaterial.scss';

export const Component = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [appBarHeight, setAppBarHeight] = useState(48);
    const { header, navigation } = usePresentation();
    const { user } = useApi();
    const location = useLocation();
    const mainRef = useRef<HTMLElement>(null);
    useTvAutoFocus(mainRef, location.pathname + location.search);

    const isMediumScreen = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    // The player has the whole window, and only somebody signed in has somewhere to go.
    const hasNavigation =
        Boolean(user) &&
        location.pathname !== '/video' &&
        !PUBLIC_PATHS.includes(location.pathname);

    // THEME-B2 `overlap: hero`: the recipe asks, the page must declare a lead image, and a compact
    // window always keeps the spacer.
    const hasLead = useHeaderLead();
    const { overlap } = effectiveHeader(header, {
        compact: !isMediumScreen,
        lead: hasLead
    });

    return (
        <LibraryProvider>
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    // The active theme's `backdrop` image (RFC-0007 §7.3), behind every page.
                    // Unset without one, and on protected surfaces, where the renderer never
                    // declares it.
                    backgroundImage: 'var(--rf-asset-backdrop, none)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundAttachment: 'fixed',
                    minHeight: '100%'
                }}
            >
                <StrictMode>
                    <OffsetAppBar
                        dense
                        elevation={4}
                        onHeightChange={setAppBarHeight}
                        recipe={header}
                        pageKey={location.key}
                        overlap={overlap}
                    >
                        <AppToolbar
                            isMenuAvailable={
                                hasNavigation &&
                                !isMediumScreen &&
                                navigation.phone === 'menu'
                            }
                            isMenuOpen={isMenuOpen}
                            onMenuButtonClick={() => setIsMenuOpen(true)}
                            isNavigationInHeader={
                                hasNavigation &&
                                isMediumScreen &&
                                navigation.place === 'header'
                            }
                        />
                        {isLibraryPath(location.pathname) && <LibraryToolbar />}
                    </OffsetAppBar>

                    {hasNavigation && !isMediumScreen && (
                        <AppNavMenu
                            anchor={
                                navigation.phone === 'dock' ? 'right' : 'left'
                            }
                            open={isMenuOpen}
                            onOpen={() => setIsMenuOpen(true)}
                            onClose={() => setIsMenuOpen(false)}
                        />
                    )}
                </StrictMode>

                <Box sx={{ display: 'flex', flexGrow: 1 }}>
                    {hasNavigation &&
                        isMediumScreen &&
                        navigation.place === 'side' && (
                            <AppSideNav
                                top={
                                    header.anchor === 'static'
                                        ? 0
                                        : appBarHeight
                                }
                            />
                        )}
                    <Box
                        component='main'
                        ref={mainRef}
                        sx={{
                            position: 'relative',
                            minWidth: 0,
                            flexGrow: 1,
                            // A page arrives from the side: it must not widen the window meanwhile.
                            overflowX: 'clip'
                        }}
                    >
                        <AppBody>
                            <Outlet />
                        </AppBody>
                    </Box>
                </Box>
            </Box>
            {hasNavigation &&
                !isMediumScreen &&
                navigation.phone === 'dock' && (
                    <Dock
                        isMenuOpen={isMenuOpen}
                        onMenuButtonClick={() => setIsMenuOpen(true)}
                    />
                )}
            <CustomCss />
        </LibraryProvider>
    );
};
