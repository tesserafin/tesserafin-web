import GlobalStyles from '@mui/material/GlobalStyles';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import React, { type FC, type PropsWithChildren } from 'react';

import { MATERIAL_THEME } from './material';

/**
 * What wins over what: the bare elements, then Material, then every rule that names no layer, which
 * are ours and those of the themes. Whichever component a rule reaches, it is enough to write it.
 * The focus ring is `!important`, which counts the other way round: from the first layer it wins.
 */
const LAYERS = '@layer focus, base, mui;';

interface MaterialProviderProps {
    /** In a React root of its own: the root of the application has written the variables. */
    nested?: boolean;
}

/** Material as the application uses it: one theme, under our own stylesheets. */
export const MaterialProvider: FC<PropsWithChildren<MaterialProviderProps>> = ({
    nested = false,
    children
}) => (
    <StyledEngineProvider enableCssLayer>
        <GlobalStyles styles={LAYERS} />
        <ThemeProvider
            theme={MATERIAL_THEME}
            defaultMode='dark'
            // The mode is written on the document with the theme, not by Material.
            colorSchemeNode={null}
            storageManager={null}
            disableStyleSheetGeneration={nested}
            noSsr
        >
            {children}
        </ThemeProvider>
    </StyledEngineProvider>
);
