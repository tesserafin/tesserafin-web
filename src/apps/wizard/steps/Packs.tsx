import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import React, { type KeyboardEvent, useId, useRef, useState } from 'react';

import {
    createContentPack,
    fetchContentPacks
} from 'apps/modern/features/contentPacks/adapters/contentPacksApi';
import { saveBrowsingPreference } from 'apps/modern/features/contentPacks/adapters/saveBrowsingPreference';
import { suggestedContentPacks } from 'apps/modern/features/contentPacks/constants/suggestedPacks';
import globalize from 'lib/globalize';
import { ContentPackBrowsingPreference } from 'lib/tesserafin-sdk/generated/models/content-pack-browsing-preference';
import { ContentPackMedia } from 'lib/tesserafin-sdk/generated/models/content-pack-media';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';
import { Title } from 'ui/components/Title/Title';

import { useAnswer, wizardApi, wizardClient } from '../api';
import { StepError, WizardStep } from '../components/WizardStep';

interface PackRow {
    /** The name it starts with, which stays what it is found by once it is renamed. */
    key: string;
    name: string;
    media: ContentPackMedia;
    selected: boolean;
    custom: boolean;
}

const same = (name: string) => name.trim().toLowerCase();

/** The chosen packs, each name once. */
const chosen = (rows: PackRow[]) => [
    ...new Map(
        rows
            .filter((row) => row.selected && row.name.trim())
            .map((row) => [
                same(row.name),
                {
                    Name: row.name.trim(),
                    Media: row.media,
                    FillsItself: row.media !== ContentPackMedia.Any
                }
            ])
    ).values()
];

/** A remote has one button to choose with, and that button would send the form. */
const onEnter = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    (event.target as HTMLElement).click();
};

const ARRANGEMENTS = [
    {
        value: ContentPackBrowsingPreference.MediaFamilyFirst,
        id: 'radioMediaFamilyFirst',
        label: 'OptionBrowseByMediaFamily'
    },
    {
        value: ContentPackBrowsingPreference.ContentPackFirst,
        id: 'radioContentPackFirst',
        label: 'OptionBrowseByContentPack'
    }
] as const;

/** The packs the household starts with, if any, and whether they lead the navigation. */
const Packs = () => {
    const arrangementTitle = useId();
    const [rows, setRows] = useState<PackRow[]>(() =>
        suggestedContentPacks().map(({ name, media }) => ({
            key: name,
            name,
            media,
            // One that fills itself asks for no work, and shows once it holds something.
            selected: media !== ContentPackMedia.Any,
            custom: false
        }))
    );
    const [added, setAdded] = useState('');
    const field = useRef<HTMLInputElement>(null);
    const { data: saved } = useAnswer(
        ['Arrangement'],
        async () =>
            (await wizardClient().getCurrentUser(false)).Configuration
                ?.ContentPackBrowsingPreference
    );
    const [picked, setPicked] = useState<ContentPackBrowsingPreference>();
    const arrangement =
        picked ?? saved ?? ContentPackBrowsingPreference.MediaFamilyFirst;

    const change = (index: number, changes: Partial<PackRow>) =>
        setRows((all) =>
            all.map((row, place) =>
                place === index ? { ...row, ...changes } : row
            )
        );

    const add = () => {
        const name = added.trim();
        if (!name) return;
        // One that is in the list already is chosen there.
        const place = rows.findIndex((row) =>
            [row.key, row.name].some((known) => same(known) === same(name))
        );
        if (place >= 0) change(place, { name, selected: true });
        else
            setRows((all) => [
                ...all,
                {
                    key: name,
                    name,
                    media: ContentPackMedia.Any,
                    selected: true,
                    custom: true
                }
            ]);
        setAdded('');
        field.current?.focus();
    };

    const submit = async () => {
        const api = wizardApi();
        const packs = chosen(rows);
        // A second try, after a failure in the middle, makes only those that are missing.
        const there = packs.length
            ? new Set(
                  (await fetchContentPacks(api)).map((pack) =>
                      same(pack.Name ?? '')
                  )
              )
            : new Set();
        let failed = false;
        for (const pack of packs) {
            if (there.has(same(pack.Name))) continue;
            await createContentPack(api, pack).catch(() => {
                failed = true;
            });
        }
        if (failed)
            throw new StepError(
                globalize.translate('MessageContentPackCreateFailed')
            );

        // What was answered before stays, unless another answer is given.
        if (!picked) return;
        const client = wizardClient();
        await saveBrowsingPreference(
            client,
            client.getCurrentUserId(),
            picked
        ).catch(() => {
            throw new StepError(
                globalize.translate('MessageBrowsingArrangementSaveFailed')
            );
        });
    };

    return (
        <WizardStep
            step='packs'
            title={globalize.translate('ContentPacks')}
            submit={submit}
        >
            <p>{globalize.translate('WizardContentPacksIntro')}</p>

            <ul className='wizardPackRows'>
                {rows.map((row, index) => {
                    const id = `${row.custom ? 'custom' : 'suggested'}Pack${index}`;
                    return (
                        <li
                            key={`${row.custom}${row.key}`}
                            className='wizardPackRow'
                            data-pack={row.key}
                            data-custom={row.custom}
                        >
                            <FormControlLabel
                                className='wizardPackToggle'
                                control={
                                    <Checkbox
                                        id={`${id}Selected`}
                                        checked={row.selected}
                                        onChange={(event) =>
                                            change(index, {
                                                selected: event.target.checked
                                            })
                                        }
                                        onKeyDown={onEnter}
                                    />
                                }
                                label={row.key}
                            />
                            <TextField
                                id={`${id}Name`}
                                className='wizardPackName'
                                value={row.name}
                                onChange={(event) =>
                                    change(index, { name: event.target.value })
                                }
                                hiddenLabel
                                fullWidth
                                slotProps={{
                                    htmlInput: {
                                        autoComplete: 'off',
                                        'aria-label': `${globalize.translate('LabelContentPackNameField')} — ${row.key}`
                                    }
                                }}
                            />
                            {row.custom && (
                                <Button
                                    variant='outlined'
                                    className='btnRemoveCustomPack'
                                    aria-label={`${globalize.translate('Delete')} — ${row.key}`}
                                    onClick={() =>
                                        setRows((all) =>
                                            all.filter(
                                                (_, place) => place !== index
                                            )
                                        )
                                    }
                                >
                                    {globalize.translate('Delete')}
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ul>

            <div className='wizardCustomPack'>
                <TextField
                    id='txtCustomPackName'
                    inputRef={field}
                    label={globalize.translate('LabelAddContentPack')}
                    value={added}
                    onChange={(event) => setAdded(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' || !added.trim()) return;
                        event.preventDefault();
                        add();
                    }}
                    fullWidth
                    slotProps={{ htmlInput: { autoComplete: 'off' } }}
                />
                <Button
                    variant='outlined'
                    className='btnAddCustomPack'
                    startIcon={<Icon name='add' />}
                    onClick={add}
                >
                    {globalize.translate('ButtonAddContentPack')}
                </Button>
            </div>

            <p className='wizardPacksNoneSelected' role='status'>
                {chosen(rows).length === 0 &&
                    globalize.translate('WizardContentPacksNoneSelected')}
            </p>

            <Title id={arrangementTitle}>
                {globalize.translate('HeaderBrowsingArrangement')}
            </Title>
            <RadioGroup
                name='browsingArrangement'
                aria-labelledby={arrangementTitle}
                value={arrangement}
                onChange={(_, value) =>
                    setPicked(value as ContentPackBrowsingPreference)
                }
            >
                {ARRANGEMENTS.map(({ value, id, label }) => (
                    <div key={value}>
                        <FormControlLabel
                            className='wizardArrangement'
                            value={value}
                            control={<Radio id={id} onKeyDown={onEnter} />}
                            label={globalize.translate(label)}
                        />
                        <p>{globalize.translate(`${label}Help`)}</p>
                    </div>
                ))}
            </RadioGroup>
        </WizardStep>
    );
};

export default Packs;
