import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import React, { type FC, useId } from 'react';

export interface Choice {
    value: string;
    label: string;
}

interface ChoiceFieldProps {
    label: string;
    help?: string;
    choices: Choice[];
    value: string;
    onChange: (value: string) => void;
}

/** One value out of a list. */
export const ChoiceField: FC<ChoiceFieldProps> = ({
    label,
    help,
    choices,
    value,
    onChange
}) => (
    <TextField
        select
        fullWidth
        id={useId()}
        label={label}
        helperText={help}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true }
        }}
    >
        {choices.map((choice) => (
            <MenuItem key={choice.value} value={choice.value}>
                {choice.label}
            </MenuItem>
        ))}
    </TextField>
);

interface ToggleFieldProps {
    label: string;
    help?: string;
    value: boolean;
    onChange: (value: boolean) => void;
}

/** Yes or no. */
export const ToggleField: FC<ToggleFieldProps> = ({
    label,
    help,
    value,
    onChange
}) => {
    const helpId = useId();

    return (
        <FormControl fullWidth>
            <FormControlLabel
                control={
                    <Checkbox
                        checked={value}
                        onChange={(_, checked) => onChange(checked)}
                        slotProps={{
                            input: { 'aria-describedby': help && helpId }
                        }}
                    />
                }
                label={label}
            />
            {help && <FormHelperText id={helpId}>{help}</FormHelperText>}
        </FormControl>
    );
};
