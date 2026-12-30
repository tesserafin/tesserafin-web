import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Stack from '@mui/material/Stack';
import React, { type FC, useState } from 'react';

import { SwitchField } from 'apps/dashboard/components/SwitchField';
import globalize from 'lib/globalize';

export interface Choice {
    id: string;
    name: string;
}

interface TicksProps {
    name: string;
    label: string;
    choices: Choice[];
    isTicked: (id: string) => boolean;
}

/** Boxes to tick: the form gets the ids of the ticked ones under one name. */
export const Ticks: FC<TicksProps> = ({ name, label, choices, isTicked }) => (
    <FormGroup role='group' aria-label={label}>
        {choices.map((choice) => (
            <FormControlLabel
                key={choice.id}
                label={choice.name}
                control={
                    <Checkbox
                        name={name}
                        value={choice.id}
                        defaultChecked={isTicked(choice.id)}
                    />
                }
            />
        ))}
    </FormGroup>
);

interface AllOrSomeProps {
    allName: string;
    someName: string;
    /** The label and the explanation of the switch are names of texts. */
    label: string;
    help: string;
    choices: Choice[];
    hasAll?: boolean;
    chosen?: string[] | null;
}

/** Everything, or what is ticked below the switch. */
export const AllOrSome: FC<AllOrSomeProps> = ({
    allName,
    someName,
    label,
    help,
    choices,
    hasAll = false,
    chosen
}) => {
    const [isAll, setIsAll] = useState(hasAll);
    return (
        <Stack>
            <SwitchField
                name={allName}
                label={label}
                help={help}
                isOn={hasAll}
                onChange={setIsAll}
            />
            <Stack sx={isAll ? { display: 'none' } : { paddingLeft: 2 }}>
                <Ticks
                    name={someName}
                    label={globalize.translate(label)}
                    choices={choices}
                    isTicked={(id) => hasAll || !!chosen?.includes(id)}
                />
            </Stack>
        </Stack>
    );
};
