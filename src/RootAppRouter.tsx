import { ThemeProvider } from '@mui/material/styles';
import React from 'react';
import { RouterProvider, createHashRouter, Outlet } from 'react-router-dom';

import { DASHBOARD_APP_ROUTES } from 'apps/dashboard/routes/routes';
import { WIZARD_APP_ROUTES } from 'apps/wizard/routes/routes';
import Backdrop from 'components/Backdrop';
import BangRedirect from 'components/router/BangRedirect';
import { VIEWER_ROUTE } from 'components/router/ViewerRoutes';
import { withPageMotion } from 'components/router/navigationMotion';
import { createRouterHistory } from 'components/router/routerHistory';
import { MATERIAL_THEME } from 'themes/material';
import { useAppTheme } from 'themes/useAppTheme';
import { AmbientLayer } from 'ui/components/Ambient/Ambient';
import { PresentationProvider } from 'ui/presentation/PresentationContext';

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
    const themeId = useAppTheme();

    return (
        <ThemeProvider
            theme={MATERIAL_THEME}
            defaultMode='dark'
            // The mode is written on the document with the theme, not by Material.
            colorSchemeNode={null}
            storageManager={null}
            noSsr
        >
            <PresentationProvider themeId={themeId}>
                <Backdrop />
                <AmbientLayer />
                <Outlet />
            </PresentationProvider>
        </ThemeProvider>
    );
}
