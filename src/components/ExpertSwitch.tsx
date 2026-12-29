import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Switch from '@mui/material/Switch';
import React, { useId } from 'react';

import { useExpertMode } from 'hooks/useExpertMode';
import globalize from 'lib/globalize';

/** Shows or hides the settings that few people need, on every page that has some. */
export const ExpertSwitch = () => {
    const [isExpert, setIsExpert] = useExpertMode();
    const helpId = useId();

    return (
        <div>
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
