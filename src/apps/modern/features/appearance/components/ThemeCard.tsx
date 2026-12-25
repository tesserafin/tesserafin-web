import React, { type FC } from 'react';

import HomeComposition from 'apps/modern/features/home/components/HomeComposition';
import type { ShownTheme } from 'themes/platform/contract';

import { ThemeFrame } from './ThemeFrame';

import './ThemeCard.scss';

/** A theme is shown on the kind of screen it would be used on. */
const PHONE = { width: 412, height: 620 };
const DESKTOP = { width: 1280, height: 800 };

interface ThemeCardProps {
    name: string;
    theme: ShownTheme;
    /** Left out where choosing it is no state. */
    chosen?: boolean;
    onChoose: () => void;
}

/** The person's own home page, as a theme draws it. */
export const ThemeCard: FC<ThemeCardProps> = ({
    name,
    theme,
    chosen,
    onChoose
}) => (
    <button
        type='button'
        className='rf-theme-card'
        aria-pressed={chosen}
        onClick={onChoose}
    >
        <ThemeFrame
            theme={theme}
            {...(window.matchMedia('(width < 600px)').matches
                ? PHONE
                : DESKTOP)}
        >
            <HomeComposition />
        </ThemeFrame>
        <span className='rf-theme-card__name'>{name}</span>
    </button>
);
