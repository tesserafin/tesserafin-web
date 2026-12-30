import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { useState } from 'react';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation
} from 'react-router-dom';

import {
    PROVIDER_KEYS_QUERY_KEY,
    saveProviderKeys,
    useProviderKeyStates
} from 'apps/dashboard/features/libraries/api/providerKeys';
import { useCountries } from 'apps/dashboard/features/libraries/api/useCountries';
import { ProviderKeyFields } from 'apps/dashboard/features/libraries/components/ProviderKeyFields';
import { hasTitles } from 'apps/dashboard/features/libraries/utils/hasTitles';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { QUERY_KEY, useConfiguration } from 'hooks/useConfiguration';
import { useCultures } from 'hooks/useCultures';
import { useExpertMode } from 'hooks/useExpertMode';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getSystemApi } from 'lib/tesserafin-sdk';
import type { ActionData } from 'types/actionData';
import Button from 'ui/components/Button/Button';
import { queryClient } from 'utils/query/queryClient';

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const form = await request.formData();

    try {
        const { data: config } = await getSystemApi(api).getConfiguration();
        await getSystemApi(api).updateConfiguration({
            serverConfiguration: {
                ...config,
                PreferredMetadataLanguage: form.get('Language')?.toString(),
                MetadataCountryCode: form.get('Country')?.toString(),
                EnableGroupingIntoCollections: form.has('GroupIntoCollections'),
                EnableFolderView: form.has('FolderView')
            }
        });
        await saveProviderKeys(api, form);
    } catch {
        return { isSaved: false };
    } finally {
        await Promise.all(
            [QUERY_KEY, PROVIDER_KEYS_QUERY_KEY].map((key) =>
                queryClient.invalidateQueries({ queryKey: [key] })
            )
        );
    }

    return { isSaved: true, savedAt: Date.now() };
};

export const Component = () => {
    const config = useConfiguration();
    const cultures = useCultures();
    const countries = useCountries();
    const providerKeys = useProviderKeyStates();
    const [isExpert] = useExpertMode();
    const navigation = useNavigation();
    const actionData = useActionData() as
        | (ActionData & { savedAt?: number })
        | undefined;
    const isSubmitting = navigation.state === 'submitting';

    // A successful save draws the form again, without the keys that were typed. A failed one keeps them.
    const [savedAt, setSavedAt] = useState<number>();
    if (actionData?.savedAt && actionData.savedAt !== savedAt) {
        setSavedAt(actionData.savedAt);
    }

    if (
        config.isPending ||
        cultures.isPending ||
        countries.isPending ||
        providerKeys.isPending
    ) {
        return <Loading />;
    }

    const isError =
        config.isError ||
        cultures.isError ||
        countries.isError ||
        providerKeys.isError;

    return (
        <Page
            id='metadataImagesConfigurationPage'
            title={globalize.translate('HeaderTitlesAndImages')}
            className='type-interior'
        >
            <Box className='content-primary'>
                {isError ? (
                    <Alert severity='error'>
                        {globalize.translate('MetadataImagesLoadError')}
                    </Alert>
                ) : (
                    <Form method='POST' key={savedAt}>
                        <Stack spacing={3}>
                            <Typography variant='h1'>
                                {globalize.translate('HeaderTitlesAndImages')}
                            </Typography>

                            {!isSubmitting && actionData && (
                                <Alert
                                    severity={
                                        actionData.isSaved ? 'success' : 'error'
                                    }
                                >
                                    {globalize.translate(
                                        actionData.isSaved
                                            ? 'SettingsSaved'
                                            : 'MetadataImagesSaveError'
                                    )}
                                </Alert>
                            )}

                            <TextField
                                name='Language'
                                select
                                label={globalize.translate('LabelLanguage')}
                                helperText={globalize.translate(
                                    'MetadataLanguageHelp'
                                )}
                                defaultValue={
                                    config.data.PreferredMetadataLanguage
                                }
                            >
                                {cultures.data
                                    .filter(hasTitles)
                                    .map((culture) => (
                                        <MenuItem
                                            key={
                                                culture.TwoLetterISOLanguageName
                                            }
                                            value={
                                                culture.TwoLetterISOLanguageName
                                            }
                                        >
                                            {culture.DisplayName}
                                        </MenuItem>
                                    ))}
                            </TextField>

                            <TextField
                                name='Country'
                                select
                                label={globalize.translate('LabelCountry')}
                                helperText={globalize.translate(
                                    'MetadataCountryHelp'
                                )}
                                defaultValue={config.data.MetadataCountryCode}
                            >
                                {countries.data.map((country) => (
                                    <MenuItem
                                        key={country.DisplayName}
                                        value={
                                            country.TwoLetterISORegionName || ''
                                        }
                                    >
                                        {country.DisplayName}
                                    </MenuItem>
                                ))}
                            </TextField>

                            <FormControl>
                                <FormControlLabel
                                    label={globalize.translate(
                                        'GroupIntoCollections'
                                    )}
                                    control={
                                        <Checkbox
                                            name='GroupIntoCollections'
                                            defaultChecked={
                                                config.data
                                                    .EnableGroupingIntoCollections
                                            }
                                        />
                                    }
                                />
                                <FormHelperText>
                                    {globalize.translate(
                                        'GroupIntoCollectionsHelp'
                                    )}
                                </FormHelperText>
                            </FormControl>

                            {/* Hidden rather than absent out of expert mode: a save keeps what was chosen. */}
                            <FormControl
                                sx={isExpert ? undefined : { display: 'none' }}
                            >
                                <FormControlLabel
                                    label={globalize.translate(
                                        'OptionDisplayFolderView'
                                    )}
                                    control={
                                        <Checkbox
                                            name='FolderView'
                                            defaultChecked={
                                                config.data.EnableFolderView
                                            }
                                        />
                                    }
                                />
                                <FormHelperText>
                                    {globalize.translate(
                                        'OptionDisplayFolderViewHelp'
                                    )}
                                </FormHelperText>
                            </FormControl>

                            <ProviderKeyFields stored={providerKeys.data} />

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

Component.displayName = 'TitlesAndImagesPage';
