import { type Theme, ThemeProvider, createTheme } from '@mui/material/styles';
import React, { type FC } from 'react';

import { opaqueColors } from 'ui/tokens/opaqueColors';

/** What the table library mixes, and the property that holds it. */
const PALETTE = {
    page: '--rf-color-background',
    table: '--rf-color-surface',
    text: '--rf-color-text',
    primary: '--rf-color-primary',
    warning: '--rf-color-warning'
} as const;

function withValues(outer: Theme): Theme {
    const { dataset } = document.documentElement;
    const style = getComputedStyle(document.documentElement);
    const properties = Object.fromEntries(
        Object.entries(PALETTE).map(([name, property]) => [
            name,
            style.getPropertyValue(property)
        ])
    ) as Record<keyof typeof PALETTE, string>;
    const painted = opaqueColors(properties, properties.page);
    const color = (name: keyof typeof PALETTE) =>
        `rgb(${painted[name].join(', ')})`;
    const { palette } = createTheme({
        palette: {
            mode: dataset.rfMode === 'light' ? 'light' : 'dark',
            background: { default: color('table'), paper: color('table') },
            text: { primary: color('text') },
            primary: { main: color('primary') },
            warning: { main: color('warning') }
        }
    });
    return { ...outer, palette: { ...outer.palette, ...palette } };
}

/**
 * Material React Table works its colours out in JavaScript, where a custom property is not a colour:
 * a page with a table gets the values those properties have when it opens.
 */
export const withTableTheme = (Page: FC) => {
    const Themed: FC = () => (
        <ThemeProvider theme={withValues}>
            <Page />
        </ThemeProvider>
    );
    return Themed;
};
