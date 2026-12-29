import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import React, { useState } from 'react';

import globalize from 'lib/globalize';
import { getSystemApi, type NetworkConfiguration } from 'lib/tesserafin-sdk';

import { getStartupApi, useAnswer, wizardApi } from '../api';
import { WizardStep } from '../components/WizardStep';

/** Whether devices outside the home reach the server. */
const RemoteAccess = () => {
    const { data: saved } = useAnswer(
        ['RemoteAccess'],
        async (api) =>
            (
                (
                    await getSystemApi(api).getNamedConfiguration({
                        key: 'network'
                    })
                ).data as NetworkConfiguration
            ).EnableRemoteAccess
    );
    const [picked, setPicked] = useState<boolean>();

    return (
        <WizardStep
            step='remoteaccess'
            title={globalize.translate('HeaderConfigureRemoteAccess')}
            submit={async () => {
                // What was answered before stays, unless another answer is given.
                if (picked === undefined) return;
                await getStartupApi(wizardApi()).setRemoteAccess({
                    startupRemoteAccessDto: { EnableRemoteAccess: picked }
                });
            }}
        >
            <div>
                <FormControlLabel
                    control={
                        <Checkbox
                            id='chkRemoteAccess'
                            checked={picked ?? saved ?? false}
                            // Neither yes nor no, while the server has not said which.
                            indeterminate={(picked ?? saved) === undefined}
                            onChange={(event) =>
                                setPicked(event.target.checked)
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
