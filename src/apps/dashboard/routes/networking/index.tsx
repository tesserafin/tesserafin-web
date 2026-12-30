import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useState } from 'react';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation
} from 'react-router-dom';

import { QUERY_KEY as REMOTE_ACCESS_QUERY_KEY } from 'apps/dashboard/features/networking/api/useRemoteAccess';
import RemoteAccessStatus from 'apps/dashboard/features/networking/components/RemoteAccessStatus';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import {
    QUERY_KEY as CONFIG_QUERY_KEY,
    useConfiguration
} from 'hooks/useConfiguration';
import { useExpertMode } from 'hooks/useExpertMode';
import {
    QUERY_KEY as NAMED_CONFIG_QUERY_KEY,
    useNamedConfiguration
} from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getSystemApi, type NetworkConfiguration } from 'lib/tesserafin-sdk';
import type { ActionData } from 'types/actionData';
import Button from 'ui/components/Button/Button';
import { queryClient } from 'utils/query/queryClient';

const CONFIG_KEY = 'network';
const BITS_PER_MEGABIT = 1e6;

/** The domain of what is often a whole address, copied from a browser. */
const readDomain = (value: string) =>
    value.replace(/^\w+:\/\//, '').replace(/(:\d+)?([/?#].*)?$/, '');

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const form = await request.formData();
    const text = (name: string) => form.get(name)?.toString().trim() ?? '';
    const list = (name: string) =>
        text(name)
            .split(/[\s,]+/)
            .filter(Boolean);
    const network: NetworkConfiguration = {
        EnableRemoteAccess: form.has('EnableRemoteAccess'),
        Domain: readDomain(text('Domain')),
        InternalHttpPort: Number(text('InternalHttpPort')),
        InternalHttpsPort: Number(text('InternalHttpsPort')),
        BaseUrl: text('BaseUrl'),
        CertificatePath: text('CertificatePath'),
        CertificatePassword: form.get('CertificatePassword')?.toString(),
        KnownProxies: list('KnownProxies'),
        LocalNetworkSubnets: list('LocalNetworkSubnets')
    };

    try {
        const system = getSystemApi(api);
        const { data: config } = await system.getConfiguration();
        // The server refuses a certificate that it cannot read, so it goes first.
        await system.updateNamedConfiguration({
            key: CONFIG_KEY,
            body: network
        });
        await system.updateConfiguration({
            serverConfiguration: {
                ...config,
                RemoteClientBitrateLimit: Math.trunc(
                    Number(text('BitrateLimit')) * BITS_PER_MEGABIT
                )
            }
        });
    } catch {
        return { isSaved: false };
    } finally {
        await Promise.all(
            [
                CONFIG_QUERY_KEY,
                NAMED_CONFIG_QUERY_KEY,
                REMOTE_ACCESS_QUERY_KEY
            ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
        );
    }

    return { isSaved: true };
};

/** A setting with its explanation: both are names of texts. */
const Setting: FC<TextFieldProps & { label: string; help: string }> = ({
    label,
    help,
    ...props
}) => (
    <TextField
        {...props}
        label={globalize.translate(label)}
        helperText={globalize.translate(help)}
    />
);

const PORT = { htmlInput: { min: 1, max: 65535 } };

export const Component = () => {
    const network = useNamedConfiguration<NetworkConfiguration>(CONFIG_KEY);
    const config = useConfiguration();
    const [isExpert] = useExpertMode();
    const [picked, setPicked] = useState<boolean>();
    const navigation = useNavigation();
    const actionData = useActionData() as ActionData | undefined;
    const isSubmitting = navigation.state === 'submitting';

    if (network.isPending || config.isPending) {
        return <Loading />;
    }

    const title = globalize.translate('TabNetworking');
    const isOpen = picked ?? network.data?.EnableRemoteAccess ?? false;

    return (
        <Page id='networkingPage' title={title} className='type-interior'>
            <Box className='content-primary'>
                {network.isError || config.isError ? (
                    <Alert severity='error'>
                        {globalize.translate('NetworkingPageLoadError')}
                    </Alert>
                ) : (
                    <Form method='POST'>
                        <Stack spacing={3}>
                            <Typography variant='h1'>{title}</Typography>

                            {!isSubmitting && actionData && (
                                <Alert
                                    severity={
                                        actionData.isSaved ? 'success' : 'error'
                                    }
                                >
                                    {globalize.translate(
                                        actionData.isSaved
                                            ? 'SettingsSaved'
                                            : 'NetworkingSaveError'
                                    )}
                                </Alert>
                            )}

                            <FormControl>
                                <FormControlLabel
                                    label={globalize.translate(
                                        'AllowRemoteAccess'
                                    )}
                                    control={
                                        <Switch
                                            name='EnableRemoteAccess'
                                            checked={isOpen}
                                            onChange={(event) =>
                                                setPicked(event.target.checked)
                                            }
                                        />
                                    }
                                />
                                <FormHelperText>
                                    {globalize.translate(
                                        'AllowRemoteAccessHelp'
                                    )}
                                </FormHelperText>
                            </FormControl>

                            <Stack
                                spacing={3}
                                sx={isOpen ? undefined : { display: 'none' }}
                            >
                                <Typography>
                                    {globalize.translate('RemoteAccessTerms')}{' '}
                                    <Link
                                        href='https://letsencrypt.org/repository/'
                                        target='_blank'
                                        rel='noreferrer'
                                    >
                                        letsencrypt.org
                                    </Link>
                                </Typography>
                                <Setting
                                    label='LabelDomain'
                                    help='LabelDomainHelp'
                                    name='Domain'
                                    placeholder='media.example.org'
                                    defaultValue={network.data.Domain}
                                />
                            </Stack>

                            {network.data.EnableRemoteAccess && (
                                <RemoteAccessStatus />
                            )}

                            {/* Hidden, these fields still give their value back to the server. */}
                            <Stack
                                spacing={3}
                                sx={isExpert ? undefined : { display: 'none' }}
                            >
                                <Alert severity='info'>
                                    {globalize.translate('NetworkRestartHelp')}
                                </Alert>
                                <Setting
                                    label='LabelLocalHttpServerPortNumber'
                                    help='LabelLocalHttpServerPortNumberHelp'
                                    name='InternalHttpPort'
                                    type='number'
                                    required
                                    slotProps={PORT}
                                    defaultValue={network.data.InternalHttpPort}
                                />
                                <Setting
                                    label='LabelHttpsPort'
                                    help='LabelHttpsPortHelp'
                                    name='InternalHttpsPort'
                                    type='number'
                                    required
                                    slotProps={PORT}
                                    defaultValue={
                                        network.data.InternalHttpsPort
                                    }
                                />
                                <Setting
                                    label='LabelBaseUrl'
                                    help='LabelBaseUrlHelp'
                                    name='BaseUrl'
                                    defaultValue={network.data.BaseUrl}
                                />
                                <Setting
                                    label='LabelCustomCertificatePath'
                                    help='LabelCustomCertificatePathHelp'
                                    name='CertificatePath'
                                    defaultValue={network.data.CertificatePath}
                                />
                                <Setting
                                    label='LabelCertificatePassword'
                                    help='LabelCertificatePasswordHelp'
                                    name='CertificatePassword'
                                    type='password'
                                    defaultValue={
                                        network.data.CertificatePassword
                                    }
                                    slotProps={{
                                        htmlInput: {
                                            autoComplete: 'new-password'
                                        }
                                    }}
                                />
                                <Setting
                                    label='LabelKnownProxies'
                                    help='LabelKnownProxiesHelp'
                                    name='KnownProxies'
                                    defaultValue={network.data.KnownProxies?.join(
                                        ', '
                                    )}
                                />
                                <Setting
                                    label='LabelLanNetworks'
                                    help='LabelLanNetworksHelp'
                                    name='LocalNetworkSubnets'
                                    defaultValue={network.data.LocalNetworkSubnets?.join(
                                        ', '
                                    )}
                                />
                                <Setting
                                    label='LabelRemoteClientBitrateLimit'
                                    help='LabelRemoteClientBitrateLimitHelp'
                                    name='BitrateLimit'
                                    type='number'
                                    slotProps={{
                                        htmlInput: {
                                            min: 0,
                                            max: 2147.25,
                                            step: 'any'
                                        }
                                    }}
                                    defaultValue={
                                        (config.data.RemoteClientBitrateLimit ??
                                            0) / BITS_PER_MEGABIT || ''
                                    }
                                />
                            </Stack>

                            <Button type='submit' size='large'>
                                {globalize.translate('Save')}
                            </Button>
                        </Stack>
                    </Form>
                )}
            </Box>
        </Page>
    );
};

Component.displayName = 'NetworkingPage';
