/**
 * GENERATED — do not edit by hand.
 * Source: tesserafin-design/themes/classic/{theme,tokens}.json
 * Regenerate: npm run generate:tokens
 */
import type { TesserafinTokens } from './types';

export const officialClassicTokens: TesserafinTokens = {
    color: {
        dark: {
            background: '#050e22',
            surface: '#07142f',
            surfaceVariant: '#0e1c3d',
            text: '#f7f8ff',
            textMuted: 'rgba(247, 248, 255, 0.72)',
            primary: '#18b8b2',
            onPrimary: '#04121b',
            accent: '#8b5cf6',
            error: '#ff5a4f',
            warning: '#f5b82e',
            success: '#18b8b2',
            focus: '#18b8b2',
            divider: 'rgba(247, 248, 255, 0.16)',
            info: '#5ab0ff',
            onAccent: '#050e22',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.4)',
            progressFill: '#18b8b2',
            scrollbarThumb: 'rgba(247, 248, 255, 0.24)',
            scrollbarTrack: '#050e22',
            osdBackground: 'rgba(8, 8, 8, 0.85)',
            osdText: '#fff'
        },
        light: {
            background: '#f7f8ff',
            surface: '#fff',
            surfaceVariant: '#e8ecf7',
            text: '#050e22',
            textMuted: 'rgba(5, 14, 34, 0.72)',
            primary: '#0d7a76',
            onPrimary: '#fff',
            accent: '#5b32c9',
            error: '#b3261e',
            warning: '#8a5a00',
            success: '#0d7a76',
            focus: '#0d7a76',
            divider: 'rgba(5, 14, 34, 0.16)',
            info: '#0b5cad',
            onAccent: '#fff',
            scrim: 'rgba(0, 0, 0, 0.85)',
            progressTrack: 'rgba(0, 0, 0, 0.25)',
            progressFill: '#0d7a76',
            scrollbarThumb: 'rgba(5, 14, 34, 0.24)',
            scrollbarTrack: '#f7f8ff',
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
            md: '0.95rem',
            lg: '1.16rem',
            xl: '1.5rem',
            xxl: '1.9rem'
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
            sm: '6px',
            md: '10px',
            lg: '14px',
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
            fast: '180ms',
            normal: '260ms',
            slow: '600ms'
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

export default officialClassicTokens;
