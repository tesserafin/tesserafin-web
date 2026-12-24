import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
    KEYED_PROVIDERS,
    PROVIDER_KEYS_QUERY_KEY,
    saveProviderKeys,
    useProviderKeyStates
} from 'apps/dashboard/features/libraries/api/providerKeys';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import React from 'react';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation
} from 'react-router-dom';
import { ActionData } from 'types/actionData';
import { queryClient } from 'utils/query/queryClient';

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    try {
        await saveProviderKeys(api, await request.formData());
    } catch {
        return { isSaved: false };
    } finally {
        await queryClient.invalidateQueries({
            queryKey: [PROVIDER_KEYS_QUERY_KEY]
        });
    }

    // A new value each time: it empties the fields that were just saved.
    return { isSaved: true, savedAt: Date.now() };
};

export const Component = () => {
    const { data: stored, isPending, isError } = useProviderKeyStates();
    const navigation = useNavigation();
    const actionData = useActionData() as
        | (ActionData & { savedAt?: number })
        | undefined;
    const isSubmitting = navigation.state === 'submitting';

    if (isPending) return <Loading />;

    return (
        <Page
            id='metadataProvidersPage'
            title={globalize.translate('HeaderMetadataProviders')}
            className='type-interior mainAnimatedPage'
        >
            <Box className='content-primary'>
                {isError ? (
                    <Alert severity='error'>
                        {globalize.translate('MetadataProvidersLoadError')}
                    </Alert>
                ) : (
                    <Form method='POST' key={actionData?.savedAt}>
                        <Stack spacing={3}>
                            {!isSubmitting && actionData && (
                                <Alert
                                    severity={
                                        actionData.isSaved ? 'success' : 'error'
                                    }
                                >
                                    {globalize.translate(
                                        actionData.isSaved
                                            ? 'SettingsSaved'
                                            : 'MetadataProvidersSaveError'
                                    )}
                                </Alert>
                            )}
                            <Typography variant='h1'>
                                {globalize.translate('HeaderMetadataProviders')}
                            </Typography>
                            <Typography>
                                {globalize.translate('MetadataProvidersHelp')}
                            </Typography>

                            {KEYED_PROVIDERS.map(({ name, setting, site }) => (
                                <Stack key={setting} spacing={1}>
                                    <Typography variant='h2'>{name}</Typography>
                                    <TextField
                                        name={setting}
                                        type='password'
                                        autoComplete='off'
                                        label={globalize.translate(
                                            'LabelProviderApiKey',
                                            name
                                        )}
                                        helperText={globalize.translate(
                                            stored[setting]
                                                ? 'ProviderApiKeyStored'
                                                : 'ProviderApiKeyMissing'
                                        )}
                                    />
                                    {stored[setting] ? (
                                        <FormControlLabel
                                            control={
                                                <Checkbox
                                                    name={`Remove${setting}`}
                                                />
                                            }
                                            label={globalize.translate(
                                                'RemoveProviderApiKey',
                                                name
                                            )}
                                        />
                                    ) : (
                                        <Link
                                            href={site}
                                            target='_blank'
                                            rel='noopener noreferrer'
                                        >
                                            {globalize.translate(
                                                'GetProviderApiKey',
                                                name
                                            )}
                                        </Link>
                                    )}
                                </Stack>
                            ))}

                            <Button
                                type='submit'
                                size='large'
                                disabled={isSubmitting}
                            >
                                {globalize.translate('Save')}
                            </Button>
                        </Stack>
                    </Form>
                )}
            </Box>
        </Page>
    );
};

Component.displayName = 'MetadataProvidersPage';
