import Box from '@mui/material/Box';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import React, { FC, StrictMode, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import AppBody from 'components/AppBody';
import ExpertSwitch from 'components/ExpertSwitch';
import OffsetAppBar from 'components/OffsetAppBar';
import AppToolbar from 'components/toolbar/AppToolbar';
import ServerButton from 'components/toolbar/ServerButton';
import NavMenu from 'components/navigation/NavMenu';
import NavSections from 'components/navigation/NavSections';
import SideNav from 'components/navigation/SideNav';
import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import { useLocale } from 'hooks/useLocale';
import { enterProtectedSurface } from 'themes/platform/protectedSurface';

import { useDashboardDestinations } from './components/navigation/useDashboardDestinations';
import HelpButton from './components/toolbar/HelpButton';
import { DASHBOARD_APP_PATHS } from './routes/routes';

import './AppOverrides.scss';

export const Component: FC = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [headerHeight, setHeaderHeight] = useState(48);
    const location = useLocation();
    const { user } = useApi();
    const { dateFnsLocale } = useLocale();

    const isMediumScreen = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const isMetadataManager = location.pathname.startsWith(
        `/${DASHBOARD_APP_PATHS.MetadataManager}`
    );
    const hasNavigation = Boolean(user) && !isMetadataManager;
    const sections = (
        <>
            <NavSections sections={useDashboardDestinations()} />
            <div data-rf-slot='nav-section'>
                <ExpertSwitch />
            </div>
        </>
    );

    // Update body class
    useEffect(() => {
        document.body.classList.add('dashboardDocument');
        // Administration decides who may do what: no theme CSS reaches it (RFC-0007 §7.2).
        const leaveProtectedSurface = enterProtectedSurface();

        return () => {
            document.body.classList.remove('dashboardDocument');
            leaveProtectedSurface();
        };
    }, []);

    return (
        <LocalizationProvider
            dateAdapter={AdapterDateFns}
            adapterLocale={dateFnsLocale}
        >
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: '100%'
                }}
            >
                <StrictMode>
                    <OffsetAppBar
                        dense
                        elevation={4}
                        onHeightChange={setHeaderHeight}
                    >
                        <AppToolbar
                            isBackButtonAvailable={appRouter.canGoBack()}
                            isDrawerAvailable={!isMediumScreen && hasNavigation}
                            isDrawerOpen={isMenuOpen}
                            onDrawerButtonClick={() => setIsMenuOpen(true)}
                            buttons={<HelpButton />}
                            className='dashboard-appBar'
                        >
                            <ServerButton />
                        </AppToolbar>
                    </OffsetAppBar>

                    {hasNavigation && !isMediumScreen && (
                        <NavMenu
                            open={isMenuOpen}
                            onOpen={() => setIsMenuOpen(true)}
                            onClose={() => setIsMenuOpen(false)}
                        >
                            {sections}
                        </NavMenu>
                    )}
                </StrictMode>

                <Box sx={{ display: 'flex', flexGrow: 1 }}>
                    {hasNavigation && isMediumScreen && (
                        <SideNav kind='menu' top={headerHeight}>
                            {sections}
                        </SideNav>
                    )}
                    <Box
                        component='main'
                        sx={{ position: 'relative', minWidth: 0, flexGrow: 1 }}
                    >
                        <AppBody>
                            <Outlet />
                        </AppBody>
                    </Box>
                </Box>
            </Box>
        </LocalizationProvider>
    );
};
