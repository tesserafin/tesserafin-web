import Stack from '@mui/material/Stack';
import React, { type FC } from 'react';

import type { ThemeMode, ThemePresentation } from 'themes/platform/contract';
import { resolvePresentation } from 'themes/platform/resolvePresentation';
import {
    VOCABULARY,
    type Choice,
    type Field
} from 'themes/platform/vocabulary';
import type { TesserafinTokens } from 'ui/tokens/types';

import { toTokenFields } from '../tokenModel';
import { ChoiceField, get, set } from './PresentationEditor';
import { TokenInput } from './TokenEditor';

const COLOURS = ['background', 'surface', 'text', 'primary', 'accent'];

/** The choices that change a theme the most, in the words of its author. */
export const ESSENTIAL_CHOICES: readonly (readonly [string, string])[] = [
    ['Surfaces', 'surface.variant'],
    ['Navigation', 'navigation.place'],
    ['Header', 'header.shape'],
    ['Home entrance', 'page.home.featured.words'],
    ['Cards', 'mediaCard.shape'],
    ['Names of the cards', 'mediaCard.titlePlacement'],
    ['Buttons', 'button.shape'],
    ['Tabs', 'tabs.mark'],
    ['Shelves', 'page.home.shelfDensity'],
    ['Artwork of a title', 'page.itemDetails.hero'],
    ['From page to page', 'motion.page']
];

export const choiceAt = (path: string): Choice => {
    let field: Field = VOCABULARY;
    for (const key of path.split('.')) {
        if (field.type !== 'group') throw new Error(`No choice at ${path}`);
        field = field.fields[key];
    }
    if (field?.type !== 'choice') throw new Error(`No choice at ${path}`);
    return field;
};

interface EssentialsProps {
    tokens: TesserafinTokens;
    mode: ThemeMode;
    presentation: ThemePresentation;
    onToken: (path: string, value: string | number) => void;
    onPresentation: (presentation: ThemePresentation) => void;
}

/** A theme in a dozen answers. Everything else follows from them, and has its own part of the form. */
export const Essentials: FC<EssentialsProps> = ({
    tokens,
    mode,
    presentation,
    onToken,
    onPresentation
}) => {
    const complete = resolvePresentation({ presentation });
    const palette = tokens.color[mode] ? mode : 'dark';
    const wanted = COLOURS.map((name) => `color.${palette}.${name}`);
    return (
        <Stack spacing={2} data-testid='theme-studio-essentials'>
            {toTokenFields(tokens)
                .filter(({ path }) => wanted.includes(path))
                .map((field) => (
                    <TokenInput
                        key={field.path}
                        field={field}
                        onChange={onToken}
                    />
                ))}
            {ESSENTIAL_CHOICES.map(([label, id]) => (
                <ChoiceField
                    key={id}
                    prefix='essential'
                    field={{ ...choiceAt(id), label, help: undefined }}
                    path={id.split('.')}
                    read={(path) => get(complete, path)}
                    write={(path, value) =>
                        onPresentation(set(presentation, path, value))
                    }
                />
            ))}
        </Stack>
    );
};
