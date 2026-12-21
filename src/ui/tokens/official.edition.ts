/**
 * GENERATED — do not edit by hand.
 * Source: tesserafin-design/themes/edition/{theme,tokens}.json
 * Regenerate: npm run generate:tokens
 */
import type { TesserafinTokens } from './types';

export const officialEditionTokens: TesserafinTokens = {
    color: {
        dark: {
            background: '#171613',
            surface: '#211f1b',
            surfaceVariant: '#302c25',
            text: '#fff6e5',
            textMuted: '#d4c7b4',
            primary: '#ffc46b',
            onPrimary: '#241607',
            accent: '#ff9975',
            error: '#ff938a',
            warning: '#f5b82e',
            success: '#93d7b5',
            focus: '#ffda91',
            divider: 'rgba(255, 246, 229, 0.21)',
            info: '#8ec5ff',
            onAccent: '#241607',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.4)',
            progressFill: '#ffc46b',
            scrollbarThumb: 'rgba(255, 246, 229, 0.24)',
            scrollbarTrack: '#171613',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        },
        light: {
            background: '#f4efe4',
            surface: '#fbf8f1',
            surfaceVariant: '#e9e1d1',
            text: '#1b1a17',
            textMuted: '#5a5345',
            primary: '#b03420',
            onPrimary: '#fff',
            accent: '#8f3a12',
            error: '#b3261e',
            warning: '#8a5a00',
            success: '#0d7a76',
            focus: '#8c2413',
            divider: 'rgba(27, 26, 23, 0.18)',
            info: '#1d4f91',
            onAccent: '#fff',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.25)',
            progressFill: '#b03420',
            scrollbarThumb: 'rgba(27, 26, 23, 0.24)',
            scrollbarTrack: '#f4efe4',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        }
    },
    typography: {
        fontFamily: {
            base: '"Figtree", "Noto Sans", sans-serif',
            mono: 'ui-monospace, monospace',
            serif: '"Newsreader", Georgia, serif'
        },
        fontSize: {
            xs: '0.72rem',
            sm: '0.82rem',
            md: '1rem',
            lg: '1.25rem',
            xl: '1.8rem',
            xxl: '2.5rem'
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
            sm: '2px',
            md: '3px',
            lg: '5px',
            full: '999px'
        }
    },
    spacing: {
        xs: '0.5rem',
        sm: '0.75rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem'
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

export default officialEditionTokens;
