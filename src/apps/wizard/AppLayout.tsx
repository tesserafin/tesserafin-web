/*
 * The wizard's route layout, reached only through `lazy: () => import('../AppLayout')` in
 * `./routes/routes.tsx`, so the one stylesheet the first run needs sits behind the route boundary
 * instead of in the initial delivery (#145).
 */
import React from 'react';
import { Outlet } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import ThemeCss from 'components/ThemeCss';

import './wizardMaterial.scss';

export function Component() {
    return (
        <>
            <main>
                <AppBody>
                    <Outlet />
                </AppBody>
            </main>
            <ThemeCss />
            <CustomCss />
        </>
    );
}
