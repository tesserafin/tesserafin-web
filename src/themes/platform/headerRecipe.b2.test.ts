import { describe, expect, it } from 'vitest';

import themeSchema from '../../../tesserafin-design/schema/theme.schema.json';

import {
    effectiveHeader,
    PLATFORM_DEFAULT_HEADER,
    resolveHeader
} from './headerRecipe';

describe('header recipe B2 keys (THEME-B2)', () => {
    it('defaults to the bar as it was: start, icons, no overlap', () => {
        const header = resolveHeader({}, 'opaque');
        expect(header.layout).toBe('start');
        expect(header.actions).toEqual({ labels: 'icons' });
        expect(header.overlap).toBe('none');
    });

    it('takes valid values and drops invalid ones key by key, keeping the sibling', () => {
        const header = resolveHeader(
            {
                layout: 'centered',
                overlap: 'everywhere',
                actions: { labels: 'iconsAndLabels', unknown: 'x' }
            },
            'opaque'
        );
        expect(header.layout).toBe('centered');
        expect(header.overlap).toBe('none');
        expect(header.actions).toEqual({ labels: 'iconsAndLabels' });
    });

    it('never throws on a hand-edited record', () => {
        for (const bad of [
            null,
            3,
            'x',
            { actions: 'iconsAndLabels' },
            { actions: [] }
        ]) {
            expect(resolveHeader(bad, 'glass').actions).toEqual(
                PLATFORM_DEFAULT_HEADER.actions
            );
        }
    });

    it('has no B3 key in the schema yet', () => {
        const props = (
            themeSchema.$defs as unknown as Record<
                string,
                { properties: object }
            >
        ).headerVariant.properties;
        expect(Object.keys(props)).not.toContain('anchor');
    });
});

describe('effectiveHeader: compact fallbacks and the page’s say on overlap (§5.2, §3.6)', () => {
    const header = resolveHeader(
        {
            layout: 'centered',
            actions: { labels: 'iconsAndLabels' },
            overlap: 'hero'
        },
        'opaque'
    );

    it('a wide window draws what the theme asked', () => {
        expect(effectiveHeader(header, { compact: false, lead: true })).toEqual(
            { layout: 'centered', labels: 'iconsAndLabels', overlap: true }
        );
    });

    it('a compact window falls back to start, icons, and keeps the spacer', () => {
        expect(effectiveHeader(header, { compact: true, lead: true })).toEqual({
            layout: 'start',
            labels: 'icons',
            overlap: false
        });
    });

    it('a page without a compatible lead image keeps the spacer', () => {
        expect(
            effectiveHeader(header, { compact: false, lead: false }).overlap
        ).toBe(false);
    });

    it('a page with a lead image never overlaps unless the theme asks', () => {
        expect(
            effectiveHeader(resolveHeader({}, 'glass'), {
                compact: false,
                lead: true
            }).overlap
        ).toBe(false);
    });
});
