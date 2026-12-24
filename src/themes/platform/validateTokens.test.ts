import { describe, expect, it } from 'vitest';

import { toTokenFields } from 'apps/modern/features/themeStudio/tokenModel';
import type { TesserafinTokens } from 'ui/tokens/types';

import classic from '../../../tesserafin-design/themes/classic/tokens.json';

import { explainTokenValue, validateTokens } from './validateTokens';

const officialClassic = classic as TesserafinTokens;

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
        ['positiveLength', '2px', true],
        ['positiveLength', '0.5rem', true],
        ['positiveLength', '0', false],
        ['positiveLength', '-2px', false],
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

    it('refuses a focus ring drawn on or inside the element', () => {
        for (const offset of ['0', '-1px', '0px']) {
            const tokens = {
                ...officialClassic,
                focus: { ...officialClassic.focus, offset }
            };
            expect(validateTokens(tokens).length).toBeGreaterThan(0);
        }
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
            'focus.width': 'positiveLength',
            'size.shelfItemWidth': 'length',
            'size.heroViewportHeight': 'viewportPercent',
            'effect.ambientBrightness': 'fraction',
            'effect.ambientSaturation': 'factor'
        });
    });
});
