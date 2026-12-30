import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useRef, useState } from 'react';

import globalize from 'lib/globalize';
import type { AccessSchedule } from 'lib/tesserafin-sdk';
import datetime from 'scripts/datetime';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

const DAYS = [
    ['Everyday', 'OptionEveryday'],
    ['Weekday', 'OptionWeekdays'],
    ['Weekend', 'OptionWeekends'],
    ['Monday', 'Monday'],
    ['Tuesday', 'Tuesday'],
    ['Wednesday', 'Wednesday'],
    ['Thursday', 'Thursday'],
    ['Friday', 'Friday'],
    ['Saturday', 'Saturday'],
    ['Sunday', 'Sunday']
] as const;

/** Every half hour of a day, up to the midnight that ends it. */
const HOURS = Array.from({ length: 49 }, (_, index) => index / 2);

const HourField: FC<{
    name: string;
    label: string;
    hours: number[];
    hour?: number;
}> = ({ name, label, hours, hour }) => (
    <TextField
        select
        name={name}
        label={label}
        defaultValue={hour}
        sx={{ minWidth: 120 }}
    >
        {hours.map((value) => (
            <MenuItem key={value} value={value}>
                {datetime.getDisplayTime(
                    new Date(2000, 0, 1, Math.trunc(value), (value % 1) * 60)
                )}
            </MenuItem>
        ))}
    </TextField>
);

/** The hours at which a user may use the server: at any time while there is none. */
export const Schedules: FC<{ saved: AccessSchedule[] }> = ({ saved }) => {
    const nextKey = useRef(saved.length);
    const [rows, setRows] = useState(() =>
        saved.map((schedule, key) => ({ key, schedule }))
    );

    const add = () => {
        const key = nextKey.current++;
        setRows((before) => [
            ...before,
            {
                key,
                schedule: { DayOfWeek: 'Everyday', StartHour: 8, EndHour: 20 }
            }
        ]);
    };

    return (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
            <Typography variant='h3'>
                {globalize.translate('HeaderAccessSchedule')}
            </Typography>
            <Typography>
                {globalize.translate('HeaderAccessScheduleHelp')}
            </Typography>
            {rows.map(({ key, schedule }) => (
                <Stack
                    key={key}
                    direction='row'
                    useFlexGap
                    spacing={2}
                    sx={{ flexWrap: 'wrap', alignItems: 'center' }}
                >
                    <TextField
                        select
                        name='DayOfWeek'
                        label={globalize.translate('LabelAccessDay')}
                        defaultValue={schedule.DayOfWeek}
                        sx={{ minWidth: 160 }}
                    >
                        {DAYS.map(([day, label]) => (
                            <MenuItem key={day} value={day}>
                                {globalize.translate(label)}
                            </MenuItem>
                        ))}
                    </TextField>
                    <HourField
                        name='StartHour'
                        label={globalize.translate('LabelAccessStart')}
                        hours={HOURS.slice(0, -1)}
                        hour={schedule.StartHour}
                    />
                    <HourField
                        name='EndHour'
                        label={globalize.translate('LabelAccessEnd')}
                        hours={HOURS.slice(1)}
                        hour={schedule.EndHour}
                    />
                    <IconButton
                        aria-label={globalize.translate('Delete')}
                        onClick={() =>
                            setRows((before) =>
                                before.filter((row) => row.key !== key)
                            )
                        }
                    >
                        <Icon name='delete' />
                    </IconButton>
                </Stack>
            ))}
            <Button type='button' onClick={add}>
                {globalize.translate('Add')}
            </Button>
        </Stack>
    );
};
