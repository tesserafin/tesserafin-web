import TextField from '@mui/material/TextField';
import React, { useState } from 'react';

import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getHttpStatus } from 'utils/httpStatus';

import { getStartupApi, useAnswer, wizardApi, wizardClient } from '../api';
import { StepError, WizardStep } from '../components/WizardStep';

/** The length the server asks of the password of an administrator. */
const PASSWORD_LENGTH = 8;

/**
 * The first administrator. The steps after this one need their session, so they are signed in the way
 * the sign-in page does it, with the password they have just typed. It is kept nowhere else.
 */
const User = () => {
    const [typed, setTyped] = useState<string>();
    const [password, setPassword] = useState('');
    const [again, setAgain] = useState('');
    const { data: current = '' } = useAnswer(
        ['User'],
        async (api) => (await getStartupApi(api).getFirstUser()).data.Name ?? ''
    );
    const name = typed ?? current;

    const submit = async () => {
        if (password !== again)
            throw new StepError(globalize.translate('PasswordMatchError'));

        const Name = name.trim();
        await getStartupApi(wizardApi()).updateStartupUser({
            startupUserDto: { Name, Password: password }
        });

        const client = wizardClient();
        try {
            await client.authenticateUserByName(Name, password);
        } catch (error) {
            // The account is there: a second try renames it and does not make another one.
            setTyped(Name);
            setPassword('');
            setAgain('');
            throw new StepError(
                globalize.translate(
                    getHttpStatus(error) === 401
                        ? 'WizardUserSignInInvalid'
                        : 'WizardUserSignInFailed'
                )
            );
        }
        ServerConnections.setLocalApiClient(client);
    };

    return (
        <WizardStep
            step='user'
            title={globalize.translate('TellUsAboutYourself')}
            submit={submit}
        >
            <p>{globalize.translate('WizardUserIntro')}</p>
            <TextField
                id='txtUsername'
                label={globalize.translate('LabelUsername')}
                value={name}
                onChange={(event) => setTyped(event.target.value)}
                required
                fullWidth
                slotProps={{
                    htmlInput: {
                        autoComplete: 'username',
                        autoCapitalize: 'off',
                        spellCheck: false
                    }
                }}
            />
            <TextField
                id='txtManualPassword'
                type='password'
                label={globalize.translate('LabelPassword')}
                helperText={globalize.translate('PasswordRequiredForAdmin')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                fullWidth
                slotProps={{
                    htmlInput: {
                        autoComplete: 'new-password',
                        minLength: PASSWORD_LENGTH
                    }
                }}
            />
            <TextField
                id='txtPasswordConfirm'
                type='password'
                label={globalize.translate('LabelPasswordConfirm')}
                value={again}
                onChange={(event) => setAgain(event.target.value)}
                required
                fullWidth
                slotProps={{ htmlInput: { autoComplete: 'new-password' } }}
            />
        </WizardStep>
    );
};

export default User;
