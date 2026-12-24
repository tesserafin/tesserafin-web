import { describe, expect, it } from 'vitest';

import { toCustomProperties } from './projectTokens';

describe('toCustomProperties', () => {
    it('names a property after the path of its token', () => {
        expect(
            toCustomProperties({
                typography: { fontSize: { lg: '1.375rem' } },
                elevation: { level2: 'none' },
                density: 'spacious',
                spacing: { md: '20px' }
            })
        ).toEqual({
            '--rf-typography-font-size-lg': '1.375rem',
            '--rf-elevation-level2': 'none',
            '--rf-density': 'spacious',
            '--rf-spacing-md': '20px'
        });
    });

    it('gives the colours of one mode, without its name', () => {
        const color = {
            dark: { surfaceVariant: '#111111' },
            light: { surfaceVariant: '#eeeeee', textMuted: '#555555' }
        };
        expect(toCustomProperties({ color }, 'light')).toEqual({
            '--rf-color-surface-variant': '#eeeeee',
            '--rf-color-text-muted': '#555555'
        });
        expect(
            toCustomProperties({ color: { dark: color.dark } }, 'light')
        ).toEqual({});
    });

    it('gives a filter beside each blur, and none at all for a blur of nothing', () => {
        expect(toCustomProperties({ blur: { sm: '0', md: '10px' } })).toEqual({
            '--rf-blur-sm': '0',
            '--rf-backdrop-filter-sm': 'none',
            '--rf-blur-md': '10px',
            '--rf-backdrop-filter-md': 'blur(10px)'
        });
    });
});
