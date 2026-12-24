import React, { StrictMode, useCallback, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Outlet, useLocation } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import OffsetAppBar from 'components/OffsetAppBar';
import ThemeCss from 'components/ThemeCss';
import { useApi } from 'hooks/useApi';
import { useHeaderLead } from 'components/toolbar/headerLead';
import { effectiveHeader, resolveHeader } from 'themes/platform/headerRecipe';
import { usePresentation } from 'ui';

import AppSideNav from './components/AppSideNav/AppSideNav';
import { isSideNavShown } from './components/AppSideNav/sideNav';
import AppToolbar from './components/AppToolbar';
import AppDrawer, { isDrawerPath } from './components/drawers/AppDrawer';
import { useTvAutoFocus } from './hooks/useTvAutoFocus';
import LibraryToolbar from './features/libraries/components/LibraryToolbar';
import { LibraryProvider } from './features/libraries/hooks/useLibrary';
import { isLibraryPath } from './features/libraries/utils/path';

import './AppOverrides.scss';
import './surfaceMaterial.scss';

export const Component = () => {
    const [isDrawerActive, setIsDrawerActive] = useState(false);
    const [appBarHeight, setAppBarHeight] = useState(48);
    const presentation = usePresentation();
    const navigationShell = presentation.navigation.shell;
    const { user } = useApi();
    const location = useLocation();
    const mainRef = useRef<HTMLElement>(null);
    useTvAutoFocus(mainRef, location.pathname + location.search);

    const isMediumScreen = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const isDrawerAvailable =
        isDrawerPath(location.pathname) && Boolean(user) && !isMediumScreen;
    const isDrawerOpen = isDrawerActive && isDrawerAvailable;
    /*
     * `navigation.shell` (THEME-IDENTITY-1): `sidebar` and `rail` move the destinations out of the
     * bar into a persistent column — on the same routes and wide screens where the bar would show
     * them, and nowhere else. Narrower than `md` the drawer serves every shell.
     */
    const sideNav = isSideNavShown({
        shell: navigationShell,
        isMediumScreen,
        isNavigationRoute: isDrawerPath(location.pathname),
        isSignedIn: Boolean(user)
    });

    const header = resolveHeader(
        presentation.header,
        presentation.surface.variant
    );
    // THEME-B2 `overlap: hero`: the recipe asks, the page must declare a lead image, and a compact
    // window always keeps the spacer.
    const hasLead = useHeaderLead();
    const { overlap } = effectiveHeader(header, {
        compact: !isMediumScreen,
        lead: hasLead
    });

    const onToggleDrawer = useCallback(() => {
        setIsDrawerActive(!isDrawerActive);
    }, [isDrawerActive, setIsDrawerActive]);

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
                    ...(header.anchor === 'fixed'
                        ? { height: '100%' }
                        : { minHeight: '100%' })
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
                            isViewNavInBar={!sideNav}
                            isDrawerAvailable={
                                !isMediumScreen && isDrawerAvailable
                            }
                            isDrawerOpen={isDrawerOpen}
                            onDrawerButtonClick={onToggleDrawer}
                        />
                        {isLibraryPath(location.pathname) && <LibraryToolbar />}
                    </OffsetAppBar>

                    {isDrawerAvailable && (
                        <AppDrawer
                            open={isDrawerOpen}
                            onClose={onToggleDrawer}
                            onOpen={onToggleDrawer}
                        />
                    )}
                </StrictMode>

                <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0 }}>
                    {sideNav && (
                        <AppSideNav
                            offsetTop={
                                header.anchor === 'static' ? 0 : appBarHeight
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
            <ThemeCss />
            <CustomCss />
        </LibraryProvider>
    );
};
