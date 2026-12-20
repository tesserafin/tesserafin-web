/**
 * GENERATED — do not edit by hand.
 * Source: tesserafin-design/themes/cinema/{theme,tokens}.json
 * Regenerate: npm run generate:tokens
 */
import type { TesserafinTokens } from './types';

export const officialCinemaTokens: TesserafinTokens = {
    color: {
        dark: {
            background: '#141414',
            surface: '#181818',
            surfaceVariant: '#292929',
            text: '#fff',
            textMuted: '#c8c8c8',
            primary: '#d81f3c',
            onPrimary: '#fff',
            accent: '#ff5962',
            error: '#ff827d',
            warning: '#f5b82e',
            success: '#69dc96',
            focus: '#fff',
            divider: 'rgba(255, 255, 255, 0.22)'
        },
        light: {
            background: '#f5f5f5',
            surface: '#fff',
            surfaceVariant: '#ededed',
            text: '#141414',
            textMuted: '#505050',
            primary: '#ba0010',
            onPrimary: '#fff',
            accent: '#b90010',
            error: '#b3261e',
            warning: '#8a5a00',
            success: '#0d7a76',
            focus: '#8c0010',
            divider: 'rgba(5, 14, 34, 0.16)'
        }
    },
    typography: {
        fontFamily: {
            base: '"Helvetica Neue", Arial, sans-serif',
            mono: 'ui-monospace, monospace'
        },
        fontSize: {
            xs: '0.72rem',
            sm: '0.82rem',
            md: '1rem',
            lg: '1.125rem',
            xl: '1.45rem',
            xxl: '2.75rem'
        },
        fontWeight: {
            regular: 400,
            medium: 500,
            bold: 700
        }
    },
    shape: {
        radius: {
            sm: '3px',
            md: '4px',
            lg: '6px',
            full: '999px'
        }
    },
    spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '0.875rem',
        lg: '1.5rem',
        xl: '2.25rem'
    },
    elevation: {
        level0: 'none',
        level1: '0 1px 2px rgba(5, 14, 34, 0.32)',
        level2: '0 2px 10px rgba(5, 14, 34, 0.4)',
        level3: '0 8px 28px rgba(5, 14, 34, 0.48)'
    },
    motion: {
        duration: {
            fast: '120ms',
            normal: '200ms',
            slow: '400ms'
        },
        easing: {
            standard: 'cubic-bezier(0.87, 0, 0.13, 1)',
            decelerate: 'cubic-bezier(0.16, 1, 0.3, 1)',
            accelerate: 'cubic-bezier(0.7, 0, 0.84, 0)'
        }
    },
    density: 'comfortable',
    blur: {
        sm: '0',
        md: '0',
        lg: '0'
    }
};

export default officialCinemaTokens;
