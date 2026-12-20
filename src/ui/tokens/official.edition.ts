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
            divider: 'rgba(255, 246, 229, 0.21)'
        },
        light: {
            background: '#faf5eb',
            surface: '#fffdf8',
            surfaceVariant: '#f0e8da',
            text: '#211f1b',
            textMuted: '#574e40',
            primary: '#854409',
            onPrimary: '#fff',
            accent: '#a1321b',
            error: '#b3261e',
            warning: '#8a5a00',
            success: '#0d7a76',
            focus: '#703807',
            divider: 'rgba(5, 14, 34, 0.16)'
        }
    },
    typography: {
        fontFamily: {
            base: '"Figtree", "Noto Sans", sans-serif',
            mono: 'ui-monospace, monospace'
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
    }
};

export default officialEditionTokens;
