/**
 * GENERATED — do not edit by hand.
 * Source: tesserafin-design/themes/vibrant/{theme,tokens}.json
 * Regenerate: npm run generate:tokens
 */
import type { TesserafinTokens } from './types';

export const officialVibrantTokens: TesserafinTokens = {
    color: {
        dark: {
            background: '#1c0b2e',
            surface: '#2b1242',
            surfaceVariant: '#45205f',
            text: '#fff1d6',
            textMuted: '#e2c3dc',
            primary: '#ffb81c',
            onPrimary: '#2a0f3d',
            accent: '#38d6c4',
            error: '#ff938a',
            warning: '#f5b82e',
            success: '#69dc96',
            focus: '#ffd873',
            divider: 'rgba(255, 241, 214, 0.26)',
            info: '#6cb4ff',
            onAccent: '#12062b',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.4)',
            progressFill: '#ff4f93',
            scrollbarThumb: 'rgba(255, 241, 214, 0.3)',
            scrollbarTrack: '#1c0b2e',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        },
        light: {
            background: '#ffc52e',
            surface: '#fff4d9',
            surfaceVariant: '#ffe08a',
            text: '#2a0f3d',
            textMuted: '#573060',
            primary: '#b00048',
            onPrimary: '#ffffff',
            accent: '#005a52',
            error: '#96121c',
            warning: '#6b3f00',
            success: '#00594a',
            focus: '#2a0f3d',
            divider: 'rgba(42, 15, 61, 0.3)',
            info: '#0a4a8c',
            onAccent: '#ffffff',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(42, 15, 61, 0.45)',
            progressFill: '#ff2f7d',
            scrollbarThumb: 'rgba(42, 15, 61, 0.45)',
            scrollbarTrack: '#ffc52e',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        }
    },
    typography: {
        fontFamily: {
            base: '"Mukta", "Noto Sans", sans-serif',
            mono: 'ui-monospace, monospace',
            serif: 'Georgia, "Noto Serif", serif'
        },
        fontSize: {
            xs: '0.8rem',
            sm: '0.92rem',
            md: '1rem',
            lg: '1.125rem',
            xl: '1.45rem',
            xxl: '2.75rem'
        },
        fontWeight: {
            regular: 400,
            medium: 600,
            bold: 800
        },
        lineHeight: {
            tight: '1.2',
            normal: '1.5',
            loose: '1.75'
        }
    },
    shape: {
        radius: {
            sm: '6px',
            md: '10px',
            lg: '18px',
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
        shelfItemWidth: '210px',
        gridItemMinWidth: '160px',
        progressBar: '7px',
        heroMaxHeight: '32rem',
        heroViewportHeight: 55
    },
    effect: {
        ambientBrightness: 0.3,
        ambientSaturation: 1
    }
};

export default officialVibrantTokens;
