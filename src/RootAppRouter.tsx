import React, { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import {
    Outlet,
    RouterProvider,
    createHashRouter,
    useLocation
} from 'react-router-dom';

import { DASHBOARD_APP_ROUTES } from 'apps/dashboard/routes/routes';
import { WIZARD_APP_ROUTES } from 'apps/wizard/routes/routes';
import Backdrop from 'components/Backdrop';
import BangRedirect from 'components/router/BangRedirect';
import { VIEWER_ROUTE } from 'components/router/ViewerRoutes';
import { withPageMotion } from 'components/router/navigationMotion';
import { createRouterHistory } from 'components/router/routerHistory';
import browser from 'scripts/browser';
import { currentSettings } from 'scripts/settings/userSettings';
import { MaterialProvider } from 'themes/MaterialProvider';
import { drawTheme, useShownTheme } from 'themes/shownTheme';
import { AmbientLayer } from 'ui/components/Ambient/Ambient';
import { PresentationProvider } from 'ui/presentation/PresentationContext';

/** Comes with the playback engine, after the first page. A television has the page of the queue. */
const NowPlayingBar =
    browser.tv || browser.xboxOne || browser.ps4
        ? null
        : lazy(() => import('apps/modern/features/nowPlaying/NowPlayingBar'));

const router = createHashRouter([
    {
        element: <RootAppLayout />,
        children: [
            VIEWER_ROUTE,
            ...DASHBOARD_APP_ROUTES,
            ...WIZARD_APP_ROUTES,
            {
                path: '!/*',
                Component: BangRedirect
            }
        ]
    }
]);

export const history = createRouterHistory(router);

// The browser would move the page being left to where the page being opened was scrolled to. Each
// page starts at the top, or returns by itself to the place it was left at.
window.history.scrollRestoration = 'manual';

const animatedRouter = withPageMotion(router);

export default function RootAppRouter() {
    return <RouterProvider router={animatedRouter} />;
}

/** What every page is shown in: the theme and the backdrop. */
function RootAppLayout() {
    const { pathname } = useLocation();
    const theme = useShownTheme(
        pathname.startsWith('/dashboard') ? 'dashboard' : 'app'
    );
    // Before anything is painted: the page and its theme change together.
    useLayoutEffect(() => drawTheme(theme), [theme]);

    // The account may have been given another theme on another device while this page was hidden.
    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState === 'visible')
                void currentSettings.refreshTheme();
        };
        document.addEventListener('visibilitychange', refresh);
        return () => document.removeEventListener('visibilitychange', refresh);
    }, []);

    return (
        <MaterialProvider>
            <PresentationProvider theme={theme}>
                <Backdrop />
                <AmbientLayer />
                <Outlet />
                {NowPlayingBar && (
                    <Suspense>
                        <NowPlayingBar />
                    </Suspense>
                )}
            </PresentationProvider>
        </MaterialProvider>
    );
}
