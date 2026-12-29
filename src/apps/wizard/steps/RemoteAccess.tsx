import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import React, { useState } from 'react';

import globalize from 'lib/globalize';

import { getStartupApi, wizardApi } from '../api';
import { WizardStep } from '../components/WizardStep';

/** Whether devices outside the home reach the server. */
const RemoteAccess = () => {
    const [allowed, setAllowed] = useState(true);

    return (
        <WizardStep
            step='remoteaccess'
            title={globalize.translate('HeaderConfigureRemoteAccess')}
            submit={async () => {
                await getStartupApi(wizardApi()).setRemoteAccess({
                    startupRemoteAccessDto: { EnableRemoteAccess: allowed }
                });
            }}
        >
            <div>
                <FormControlLabel
                    control={
                        <Checkbox
                            id='chkRemoteAccess'
                            checked={allowed}
                            onChange={(event) =>
                                setAllowed(event.target.checked)
                            }
                        />
                    }
                    label={globalize.translate('AllowRemoteAccess')}
                />
                <p>{globalize.translate('AllowRemoteAccessHelp')}</p>
            </div>
        </WizardStep>
    );
};

export default RemoteAccess;
