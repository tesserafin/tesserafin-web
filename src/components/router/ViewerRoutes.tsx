import React from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';

import LegacyAppLayout from 'apps/legacy/AppLayout';
import { ASYNC_PUBLIC_ROUTES } from 'apps/legacy/routes/asyncRoutes/public';
import { ASYNC_USER_ROUTES as LEGACY_ASYNC_USER_ROUTES } from 'apps/legacy/routes/asyncRoutes/user';
import { LEGACY_PUBLIC_ROUTES } from 'apps/legacy/routes/legacyRoutes/public';
import { LEGACY_USER_ROUTES as LEGACY_VIEW_USER_ROUTES } from 'apps/legacy/routes/legacyRoutes/user';
import { ASYNC_USER_ROUTES as MODERN_ASYNC_USER_ROUTES } from 'apps/modern/routes/asyncRoutes/user';
import { LEGACY_USER_ROUTES as MODERN_VIEW_USER_ROUTES } from 'apps/modern/routes/legacyRoutes/user';
import ConnectionRequired from 'components/ConnectionRequired';
import layoutManager from 'components/layoutManager';

import { toAsyncPageRoute } from './AsyncRoute';
import ErrorBoundary from './ErrorBoundary';
import FallbackRoute from './FallbackRoute';
import { toViewManagerPageRoute } from './LegacyRoute';

const asyncUserRoutes = layoutManager.modern
    ? MODERN_ASYNC_USER_ROUTES
    : LEGACY_ASYNC_USER_ROUTES;
const viewUserRoutes = layoutManager.modern
    ? MODERN_VIEW_USER_ROUTES
    : LEGACY_VIEW_USER_ROUTES;

export const VIEWER_ROUTE: RouteObject = {
    path: '/*',
    ...(layoutManager.modern
        ? { lazy: () => import('apps/modern/AppLayout') }
        : { Component: LegacyAppLayout }),
    children: [
        { index: true, element: <Navigate replace to='/home' /> },
        {
            Component: ConnectionRequired,
            children: [
                ...asyncUserRoutes.map(toAsyncPageRoute),
                ...viewUserRoutes.map(toViewManagerPageRoute)
            ],
            ErrorBoundary
        },
        {
            element: <ConnectionRequired level='public' />,
            children: [
                ...ASYNC_PUBLIC_ROUTES.map(toAsyncPageRoute),
                ...LEGACY_PUBLIC_ROUTES.map(toViewManagerPageRoute),
                { path: '*', Component: FallbackRoute }
            ]
        }
    ]
};
