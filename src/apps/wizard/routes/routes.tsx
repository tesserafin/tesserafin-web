import React from 'react';
import { Navigate, RouteObject } from 'react-router-dom';

import ConnectionRequired from 'components/ConnectionRequired';
import ErrorBoundary from 'components/router/ErrorBoundary';

import { WIZARD_STEPS } from './steps';

export const WIZARD_APP_ROUTES: RouteObject[] = [
    {
        element: <ConnectionRequired level='wizard' />,
        children: [
            {
                // Seen once: neither its style nor its pages are part of the first load (#145).
                lazy: () => import('../AppLayout'),
                path: 'wizard',
                children: [
                    { index: true, element: <Navigate replace to='start' /> },
                    ...WIZARD_STEPS.map((step) => ({
                        path: step,
                        lazy: async () => ({
                            Component: (await import('../steps')).STEPS[step]
                        })
                    }))
                ],
                ErrorBoundary
            }
        ]
    }
];
