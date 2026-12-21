import { describe, expect, it } from 'vitest';

import { toTokenFields } from 'apps/modern/features/themeStudio/tokenModel';
import { officialClassicTokens as officialClassic } from 'ui/tokens/official.classic';

import { explainTokenValue, validateTokens } from './validateTokens';

describe('explainTokenValue', () => {
    it.each([
        ['unitless', '1.5', true],
        ['unitless', '1.5rem', false],
        ['fraction', 0.3, true],
        ['fraction', 1.2, false],
        ['fraction', '0.3', false],
        ['factor', 1.6, true],
        ['factor', 2.5, false],
        ['viewportPercent', 55, true],
        ['viewportPercent', 55.5, false],
        ['viewportPercent', 10, false],
        ['weight', 400, true],
        ['weight', '400', false]
    ] as const)('%s %j → valid=%s', (kind, value, valid) => {
        expect(explainTokenValue(kind, value) === null).toBe(valid);
    });
});

describe('the new token groups', () => {
    it('are valid in every official theme and rejected when missing', () => {
        expect(validateTokens(officialClassic)).toEqual([]);
        const { focus: _focus, ...withoutFocus } = officialClassic;
        expect(validateTokens(withoutFocus).length).toBeGreaterThan(0);
    });

    it('reach the Studio with the kind that validates them', () => {
        const kinds = Object.fromEntries(
            toTokenFields(officialClassic).map((field) => [
                field.path,
                field.kind
            ])
        );
        expect(kinds).toMatchObject({
            'color.dark.osdBackground': 'color',
            'typography.fontFamily.serif': 'free',
            'typography.lineHeight.normal': 'unitless',
            'focus.width': 'length',
            'size.shelfItemWidth': 'length',
            'size.heroViewportHeight': 'viewportPercent',
            'effect.ambientBrightness': 'fraction',
            'effect.ambientSaturation': 'factor'
        });
    });
});
