import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Switch from '@mui/material/Switch';
import React, { type FC, useId } from 'react';

import globalize from 'lib/globalize';

interface SwitchFieldProps {
    name: string;
    /** The label and the explanation are names of texts. */
    label: string;
    help?: string;
    isOn?: boolean;
    onChange?: (isOn: boolean) => void;
}

/** A setting that is on or off. The form of the page reads its value. */
export const SwitchField: FC<SwitchFieldProps> = ({
    name,
    label,
    help,
    isOn,
    onChange
}) => {
    const helpId = useId();
    return (
        <FormControl>
            <FormControlLabel
                label={globalize.translate(label)}
                control={
                    <Switch
                        name={name}
                        defaultChecked={isOn}
                        onChange={(event) => onChange?.(event.target.checked)}
                        slotProps={{
                            input: {
                                'aria-describedby': help ? helpId : undefined
                            }
                        }}
                    />
                }
            />
            {help && (
                <FormHelperText id={helpId}>
                    {globalize.translate(help)}
                </FormHelperText>
            )}
        </FormControl>
    );
};
