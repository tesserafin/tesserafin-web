import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Switch from '@mui/material/Switch';
import React, { type FC, useId } from 'react';
import { Link } from 'react-router-dom';

import HomeComposition from 'apps/modern/features/home/components/HomeComposition';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { UserSettings } from 'scripts/settings/userSettings';
import type { ShownTheme } from 'themes/platform/contract';
import {
    modeOf,
    OFFICIAL_THEMES,
    officialTheme,
    readChoice,
    themeChoice
} from 'themes/registry';
import { Title } from 'ui';
import Button from 'ui/components/Button/Button';
import { SelectField } from 'ui/components/Field/SelectField';

import { useAppearance } from '../hooks/useAppearance';
import { useOwnTheme } from '../hooks/useOwnTheme';
import { ThemeFrame } from './ThemeFrame';

import './Appearance.scss';

const MODES = [
    ['auto', 'ThemeModeDevice'],
    ['light', 'ThemeModeLight'],
    ['dark', 'ThemeModeDark']
] as const;

/** A theme is shown on the kind of screen it would be used on. */
const PHONE = { width: 412, height: 620 };
const DESKTOP = { width: 1280, height: 800 };

interface ThemeCardProps {
    name: string;
    theme: ShownTheme;
    chosen: boolean;
    onChoose: () => void;
}

/** The person's own home page, as a theme draws it. */
const ThemeCard: FC<ThemeCardProps> = ({ name, theme, chosen, onChoose }) => (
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

/** The theme of a person: a gallery of what there is, each applied as soon as it is chosen. */
export const Appearance: FC<{ settings: UserSettings }> = ({ settings }) => {
    const { user } = useApi();
    const modeLabel = useId();
    const {
        here,
        choice,
        own,
        published,
        dashboard,
        choose,
        chooseOwn,
        followAccount,
        chooseForDashboard
    } = useAppearance(settings);
    const ownTheme = useOwnTheme(published);
    const current = readChoice(choice)!;
    const mode = modeOf(choice);

    return (
        <div className='rf-appearance'>
            <Title kind='page' level={1}>
                {globalize.translate('Appearance')}
            </Title>

            <div className='rf-appearance__themes'>
                {OFFICIAL_THEMES.map(({ id, name }) => (
                    <ThemeCard
                        key={id}
                        name={name}
                        theme={officialTheme(themeChoice(id, mode))}
                        chosen={!own && id === current.theme.id}
                        onChoose={() => choose(themeChoice(id, mode), here)}
                    />
                ))}
                {ownTheme && (
                    <ThemeCard
                        name={globalize.translate('ThemeYours')}
                        theme={ownTheme}
                        chosen={own === 'account'}
                        onChoose={chooseOwn}
                    />
                )}
            </div>

            {!own && current.theme.modes.length > 1 && (
                <div className='rf-appearance__choice'>
                    <span id={modeLabel}>
                        {globalize.translate('ThemeMode')}
                    </span>
                    <RadioGroup
                        row
                        aria-labelledby={modeLabel}
                        value={current.mode}
                        onChange={(_event, value) =>
                            choose(themeChoice(current.theme.id, value), here)
                        }
                    >
                        {MODES.map(([value, label]) => (
                            <FormControlLabel
                                key={value}
                                value={value}
                                control={<Radio />}
                                label={globalize.translate(label)}
                            />
                        ))}
                    </RadioGroup>
                </div>
            )}

            <FormControlLabel
                control={
                    <Switch
                        checked={here}
                        onChange={(_event, checked) =>
                            checked ? choose(choice, true) : followAccount()
                        }
                    />
                }
                label={globalize.translate('ThemeOnlyHere')}
            />

            {user?.Policy?.IsAdministrator && (
                <SelectField
                    name='dashboardTheme'
                    label={globalize.translate('LabelDashboardTheme')}
                    value={dashboard}
                    onChange={chooseForDashboard}
                    options={[
                        {
                            value: '',
                            label: globalize.translate('FollowAppTheme')
                        },
                        ...OFFICIAL_THEMES.flatMap(({ id, name, modes }) =>
                            modes.map((lit) => ({
                                value: themeChoice(id, lit),
                                label:
                                    modes.length > 1
                                        ? `${name} · ${globalize.translate(lit === 'light' ? 'ThemeModeLight' : 'ThemeModeDark')}`
                                        : name
                            }))
                        )
                    ]}
                />
            )}

            <div className='rf-appearance__choice'>
                <span>{globalize.translate('ThemeStudioHelp')}</span>
                <Button
                    component={Link}
                    to='/themestudio'
                    variant='outlined'
                    data-testid='theme-studio-link'
                >
                    {globalize.translate('HeaderThemeStudio')}
                </Button>
            </div>
        </div>
    );
};
