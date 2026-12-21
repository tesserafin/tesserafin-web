/**
 * GENERATED — do not edit by hand.
 * Source: tesserafin-design/themes/cinema/{theme,tokens}.json
 * Regenerate: npm run generate:tokens
 */
import type { TesserafinTokens } from './types';

export const officialCinemaTokens: TesserafinTokens = {
    color: {
        dark: {
            background: '#0d0a0b',
            surface: '#1a1113',
            surfaceVariant: '#321820',
            text: '#f6efe6',
            textMuted: '#d3c5b4',
            primary: '#d4a24c',
            onPrimary: '#1a0c0f',
            accent: '#e58a90',
            error: '#ff938a',
            warning: '#f5b82e',
            success: '#69dc96',
            focus: '#ffd88a',
            divider: 'rgba(246, 239, 230, 0.22)',
            info: '#6cb4ff',
            onAccent: '#1a0c0f',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.4)',
            progressFill: '#d4a24c',
            scrollbarThumb: 'rgba(246, 239, 230, 0.24)',
            scrollbarTrack: '#0d0a0b',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        },
        light: {
            background: '#f7f1e8',
            surface: '#fffaf2',
            surfaceVariant: '#ecdfd0',
            text: '#1f1013',
            textMuted: '#5c464a',
            primary: '#7a1a2e',
            onPrimary: '#fff',
            accent: '#7a4a0c',
            error: '#b3261e',
            warning: '#8a5a00',
            success: '#0d7a76',
            focus: '#5e1122',
            divider: 'rgba(5, 14, 34, 0.16)',
            info: '#0b5cad',
            onAccent: '#fff',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.25)',
            progressFill: '#7a1a2e',
            scrollbarThumb: 'rgba(31, 16, 19, 0.24)',
            scrollbarTrack: '#f7f1e8',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        }
    },
    typography: {
        fontFamily: {
            base: '"Figtree", "Noto Sans", sans-serif',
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
