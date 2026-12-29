import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Switch from '@mui/material/Switch';
import React, { useId } from 'react';

import globalize from 'lib/globalize';

import { useExpertMode } from '../hooks/useExpertMode';

/** Shows or hides, on every page of the dashboard, the settings that few people need. */
export const ExpertSwitch = () => {
    const [isExpert, setIsExpert] = useExpertMode();
    const helpId = useId();

    return (
        <div data-rf-slot='nav-section'>
            <FormControlLabel
                sx={{ mx: 1 }}
                label={globalize.translate('ExpertMode')}
                control={
                    <Switch
                        checked={isExpert}
                        onChange={(_, checked) => setIsExpert(checked)}
                        slotProps={{ input: { 'aria-describedby': helpId } }}
                    />
                }
            />
            <FormHelperText id={helpId} sx={{ mx: 1.75 }}>
                {globalize.translate('ExpertModeHelp')}
            </FormHelperText>
        </div>
    );
};

export default ExpertSwitch;
