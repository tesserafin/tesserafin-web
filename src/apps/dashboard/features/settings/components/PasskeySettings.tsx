import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { useEffect, useMemo, useState } from 'react';

import globalize from 'lib/globalize';
import {
    allowedOrigins,
    parseOriginList,
    validatePasskeySettings
} from 'lib/passkeys/relyingParty';

export interface PasskeySettingsProps {
    /** The saved values. */
    enabled: boolean;
    rpId: string;
    origins: string[];
    /** Told whenever the settings become valid or not, so the page can refuse to save them. */
    onValidityChange: (valid: boolean) => void;
    /** Where the dashboard is open, for the live check. */
    here?: { origin: string; hostname: string; isSecureContext: boolean };
}

const currentPage = () => ({
    origin: window.location.origin,
    hostname: window.location.hostname,
    isSecureContext: window.isSecureContext
});

/**
 * Dashboard → General → Passkeys (RFC-0012 §4.1, P5): turn passkeys on, name the domain they belong to,
 * and, when the server is reached on more than the domain itself, the exact addresses allowed to use
 * them. A live check says whether passkeys will work on the page the admin has open, and which
 * addresses they will work on otherwise.
 */
export function PasskeySettings({
    enabled: savedEnabled,
    rpId: savedRpId,
    origins: savedOrigins,
    onValidityChange,
    here = currentPage()
}: Readonly<PasskeySettingsProps>) {
    const [enabled, setEnabled] = useState(savedEnabled);
    const [rpId, setRpId] = useState(savedRpId);
    const [originsText, setOriginsText] = useState(savedOrigins.join('\n'));

    const settings = useMemo(
        () => ({ enabled, rpId, origins: parseOriginList(originsText) }),
        [enabled, rpId, originsText]
    );
    const errors = useMemo(() => validatePasskeySettings(settings), [settings]);
    const valid = errors.length === 0;

    useEffect(() => onValidityChange(valid), [valid, onValidityChange]);

    const rpError = errors.find((e) => e.key.startsWith('PasskeyDomain'));
    const originErrors = errors.filter((e) =>
        e.key.startsWith('PasskeyOrigin')
    );
    const allowed = valid && rpId ? allowedOrigins(settings) : [];
    const worksHere =
        allowed.includes(here.origin.toLowerCase()) && here.isSecureContext;
    const domainChanged = !!savedRpId && rpId !== savedRpId;

    return (
        <Stack
            spacing={2}
            component='fieldset'
            className='rf-passkey-settings'
            sx={{ border: 0, p: 0, m: 0 }}
        >
            <Typography variant='h2' component='legend'>
                {globalize.translate('Passkeys')}
            </Typography>

            <FormControl>
                <FormControlLabel
                    control={
                        <Checkbox
                            name='PasskeysEnabled'
                            checked={enabled}
                            onChange={(e) => setEnabled(e.target.checked)}
                        />
                    }
                    label={globalize.translate('EnablePasskeys')}
                />
            </FormControl>

            <TextField
                name='PasskeyRelyingPartyId'
                label={globalize.translate('LabelPasskeyDomain')}
                value={rpId}
                onChange={(e) => setRpId(e.target.value)}
                error={!!rpError}
                helperText={
                    rpError
                        ? globalize.translate(rpError.key, ...rpError.args)
                        : globalize.translate('LabelPasskeyDomainHelp')
                }
                slotProps={{
                    htmlInput: { autoCapitalize: 'off', spellCheck: false }
                }}
            />

            <TextField
                name='PasskeyAllowedOrigins'
                label={globalize.translate('LabelPasskeyOrigins')}
                value={originsText}
                onChange={(e) => setOriginsText(e.target.value)}
                multiline
                minRows={2}
                error={originErrors.length > 0}
                helperText={
                    originErrors.length > 0
                        ? originErrors
                              .map((e) => globalize.translate(e.key, ...e.args))
                              .join(' ')
                        : globalize.translate('LabelPasskeyOriginsHelp')
                }
                slotProps={{
                    htmlInput: { autoCapitalize: 'off', spellCheck: false }
                }}
            />

            {domainChanged && (
                <Alert severity='warning'>
                    {globalize.translate(
                        'PasskeyDomainChangeWarning',
                        savedRpId
                    )}
                </Alert>
            )}

            {enabled && valid && rpId && (
                <Alert
                    severity={worksHere ? 'success' : 'info'}
                    role='status'
                    data-rf-passkey-check
                >
                    {worksHere
                        ? globalize.translate(
                              'PasskeyCheckWorksHere',
                              here.origin
                          )
                        : globalize.translate(
                              'PasskeyCheckElsewhere',
                              allowed.join(', '),
                              here.origin
                          )}
                </Alert>
            )}
        </Stack>
    );
}
