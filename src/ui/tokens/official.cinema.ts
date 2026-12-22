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
            divider: 'rgba(255, 255, 255, 0.22)',
            info: '#6cb4ff',
            onAccent: '#141414',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.4)',
            progressFill: '#d81f3c',
            scrollbarThumb: 'rgba(255, 255, 255, 0.24)',
            scrollbarTrack: '#141414',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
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
            divider: 'rgba(5, 14, 34, 0.16)',
            info: '#0b5cad',
            onAccent: '#fff',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.25)',
            progressFill: '#ba0010',
            scrollbarThumb: 'rgba(20, 20, 20, 0.24)',
            scrollbarTrack: '#f5f5f5',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        }
    },
    typography: {
        fontFamily: {
            base: '"Helvetica Neue", Arial, sans-serif',
            mono: 'ui-monospace, monospace',
            serif: 'Georgia, "Noto Serif", serif'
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
        },
        lineHeight: {
            tight: '1.2',
            normal: '1.5',
            loose: '1.75'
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
    },
    focus: {
        width: '2px',
        offset: '2px'
    },
    size: {
        shelfItemWidth: '260px',
        gridItemMinWidth: '160px',
        progressBar: '4px',
        heroMaxHeight: '34rem',
        heroViewportHeight: 55
    },
    effect: {
        ambientBrightness: 0.3,
        ambientSaturation: 1
    }
};

export default officialCinemaTokens;
