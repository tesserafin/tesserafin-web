import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Switch from '@mui/material/Switch';
import React, { type FC, useId, useState } from 'react';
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
import {
    chooseTextSize,
    TEXT_SIZES,
    type TextSize,
    textSize
} from 'themes/textSize';
import { SelectField } from 'ui/components/Field/SelectField';

import { useAppearance } from '../hooks/useAppearance';
import { useOwnTheme } from '../hooks/useOwnTheme';
import { ThemeCard } from './ThemeCard';

import './Appearance.scss';

const SIZES: Record<TextSize, string> = {
    small: 'Small',
    normal: 'Normal',
    large: 'Large',
    larger: 'ExtraLarge'
};

const MODES = [
    ['auto', 'ThemeModeDevice'],
    ['light', 'ThemeModeLight'],
    ['dark', 'ThemeModeDark']
] as const;

/** The theme of a person: a gallery of what there is, each applied as soon as it is chosen. */
export const Appearance: FC<{ settings: UserSettings }> = ({ settings }) => {
    const { user } = useApi();
    const modeLabel = useId();
    const sizeLabel = useId();
    const [size, setSize] = useState(textSize);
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

            <div className='rf-theme-cards'>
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

            <div className='rf-appearance__choice'>
                <span id={sizeLabel}>
                    {globalize.translate('LabelTextSize')}
                </span>
                <RadioGroup
                    row
                    aria-labelledby={sizeLabel}
                    value={size}
                    onChange={(_event, value) => {
                        chooseTextSize(value as TextSize);
                        setSize(value as TextSize);
                    }}
                >
                    {TEXT_SIZES.map((value) => (
                        <FormControlLabel
                            key={value}
                            value={value}
                            control={<Radio />}
                            label={globalize.translate(SIZES[value])}
                        />
                    ))}
                </RadioGroup>
            </div>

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
