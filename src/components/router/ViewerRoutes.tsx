import React from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';

import { ASYNC_PUBLIC_ROUTES } from 'apps/legacy/routes/asyncRoutes/public';
import { LEGACY_PUBLIC_ROUTES } from 'apps/legacy/routes/legacyRoutes/public';
import { ASYNC_USER_ROUTES } from 'apps/modern/routes/asyncRoutes/user';
import { LEGACY_USER_ROUTES } from 'apps/modern/routes/legacyRoutes/user';
import ConnectionRequired from 'components/ConnectionRequired';

import { toAsyncPageRoute } from './AsyncRoute';
import ErrorBoundary from './ErrorBoundary';
import FallbackRoute from './FallbackRoute';
import { toViewManagerPageRoute } from './LegacyRoute';
import PageTransition from './PageTransition';

export const VIEWER_ROUTE: RouteObject = {
    path: '/*',
    lazy: () => import('apps/modern/AppLayout'),
    children: [
        { index: true, element: <Navigate replace to='/home' /> },
        {
            Component: ConnectionRequired,
            children: [
                {
                    Component: PageTransition,
                    children: [
                        ...ASYNC_USER_ROUTES.map(toAsyncPageRoute),
                        ...LEGACY_USER_ROUTES.map(toViewManagerPageRoute)
                    ]
                }
            ],
            ErrorBoundary
        },
        {
            element: <ConnectionRequired level='public' />,
            children: [
                {
                    Component: PageTransition,
                    children: [
                        ...ASYNC_PUBLIC_ROUTES.map(toAsyncPageRoute),
                        ...LEGACY_PUBLIC_ROUTES.map(toViewManagerPageRoute),
                        { path: '*', Component: FallbackRoute }
                    ]
                }
            ]
        }
    ]
};
