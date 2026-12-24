import { describe, expect, it } from 'vitest';

import { effectiveHeader } from './headerRecipe';
import { DEFAULT_PRESENTATION } from './resolvePresentation';

const header = {
    ...DEFAULT_PRESENTATION.header,
    layout: 'centered',
    actions: { labels: 'iconsAndLabels' },
    overlap: 'hero'
} as const;

describe('effectiveHeader', () => {
    it('draws what the theme chose on a wide window', () => {
        expect(effectiveHeader(header, { compact: false, lead: true })).toEqual(
            { layout: 'centered', labels: 'iconsAndLabels', overlap: true }
        );
    });

    it('keeps a narrow window simple', () => {
        expect(effectiveHeader(header, { compact: true, lead: true })).toEqual({
            layout: 'start',
            labels: 'icons',
            overlap: false
        });
    });

    it('runs under the header only on a page that opens on a large picture', () => {
        expect(
            effectiveHeader(header, { compact: false, lead: false }).overlap
        ).toBe(false);
    });
});
