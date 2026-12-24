import {
    type SupportedColorScheme,
    ThemeProvider,
    useColorScheme
} from '@mui/material/styles';
import React, { useEffect } from 'react';
import { RouterProvider, createHashRouter, Outlet } from 'react-router-dom';

import { DASHBOARD_APP_ROUTES } from 'apps/dashboard/routes/routes';
import { WIZARD_APP_ROUTES } from 'apps/wizard/routes/routes';
import Backdrop from 'components/Backdrop';
import BangRedirect from 'components/router/BangRedirect';
import { VIEWER_ROUTE } from 'components/router/ViewerRoutes';
import { withPageMotion } from 'components/router/navigationMotion';
import { createRouterHistory } from 'components/router/routerHistory';
import { ThemeStorageManager } from 'themes/themeStorageManager';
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
    // No explicit theme id: this tree is driven by the legacy THEME_CHANGE event bus, same as
    // ThemeStorageManager below (RFC-0005 §9.1) — see themes/useAppTheme.ts.
    const { theme: appTheme, activeThemeId } = useAppTheme();

    return (
        <ThemeProvider
            theme={appTheme}
            defaultMode='dark'
            storageManager={ThemeStorageManager}
        >
            {/*
             * Inside `ThemeProvider` and keyed on the SAME `activeThemeId` it uses, so the
             * palette and the presentation can never describe different themes — `activeThemeId`
             * is already the id after the unrenderable-theme fallback, not the requested one.
             */}
            <PresentationProvider themeId={activeThemeId}>
                <ColorSchemeSync themeId={activeThemeId} />
                <Backdrop />
                <AmbientLayer />
                <Outlet />
            </PresentationProvider>
        </ThemeProvider>
    );
}

/**
 * Actively re-applies `themeId` as the MUI color scheme, from inside the `<ThemeProvider>` it
 * configures. `ThemeStorageManager` alone (passive, event-bus driven) is not enough once color
 * schemes load lazily (RFC-0005 §9.1): MUI's `setColorScheme` validates against the schemes the
 * *current* theme object already knows about and silently drops an id it does not recognize yet,
 * without retrying (see `themes/useAppTheme.ts`'s `AppTheme.activeThemeId` doc). Listing
 * `setColorScheme` itself as an effect dependency is what makes this self-heal: once the theme
 * rebuilds with the newly-loaded scheme, MUI hands out a new `setColorScheme` (its identity is
 * tied to the up-to-date set of known schemes), the effect re-fires, and the retry succeeds.
 */
function ColorSchemeSync({ themeId }: { themeId: string }) {
    const { setColorScheme } = useColorScheme();

    useEffect(() => {
        setColorScheme(themeId as SupportedColorScheme);
    }, [themeId, setColorScheme]);

    return null;
}
