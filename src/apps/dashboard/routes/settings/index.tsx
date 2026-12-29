import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useLocalizationOptions } from 'apps/dashboard/features/settings/api/useLocalizationOptions';
import { QUERY_KEY as SERVER_UPDATE_QUERY_KEY } from 'apps/dashboard/features/system/api/useServerUpdate';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import {
    QUERY_KEY as CONFIGURATION_QUERY_KEY,
    useConfiguration
} from 'hooks/useConfiguration';
import { QUERY_KEY as SYSTEM_INFO_QUERY_KEY } from 'hooks/useSystemInfo';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import React, { useCallback, useEffect, useState } from 'react';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation
} from 'react-router-dom';
import InputAdornment from '@mui/material/InputAdornment';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Checkbox from '@mui/material/Checkbox';
import Button from 'ui/components/Button/Button';
import Link from '@mui/material/Link';
import DirectoryBrowser from 'components/directorybrowser/directorybrowser';
import { getSystemApi } from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';
import { ActionData } from 'types/actionData';
import { PasskeySettings } from 'apps/dashboard/features/settings/components/PasskeySettings';
import { parseOriginList } from 'lib/passkeys/relyingParty';
import { getHttpStatus } from 'utils/httpStatus';
import { Icon } from 'ui/components/Icon/Icon';

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const { data: config } = await getSystemApi(api).getConfiguration();
    const formData = await request.formData();

    config.ServerName = formData.get('ServerName')?.toString();
    config.UICulture = formData.get('UICulture')?.toString();
    config.CachePath = formData.get('CachePath')?.toString();
    config.MetadataPath = formData.get('MetadataPath')?.toString();
    config.EnableUpdateCheck =
        formData.get('EnableUpdateCheck')?.toString() === 'on';
    config.QuickConnectAvailable =
        formData.get('QuickConnectAvailable')?.toString() === 'on';
    config.PasskeysEnabled =
        formData.get('PasskeysEnabled')?.toString() === 'on';
    config.PasskeyRelyingPartyId =
        formData.get('PasskeyRelyingPartyId')?.toString().trim() || null;
    config.PasskeyAllowedOrigins = parseOriginList(
        formData.get('PasskeyAllowedOrigins')?.toString() ?? ''
    );
    config.LibraryScanFanoutConcurrency = parseInt(
        formData.get('LibraryScanFanoutConcurrency')?.toString() || '0',
        10
    );
    config.ParallelImageEncodingLimit = parseInt(
        formData.get('ParallelImageEncodingLimit')?.toString() || '0',
        10
    );

    try {
        await getSystemApi(api).updateConfiguration({
            serverConfiguration: config
        });
    } catch (error) {
        // The page checks the passkey settings first; the server's own check is the backstop.
        if (getHttpStatus(error) === 400) {
            return { isSaved: false, error: 'PasskeysSettingsRefused' };
        }
        throw error;
    }

    void queryClient.invalidateQueries({
        queryKey: [CONFIGURATION_QUERY_KEY]
    });
    void queryClient.invalidateQueries({
        queryKey: [SYSTEM_INFO_QUERY_KEY]
    });
    void queryClient.invalidateQueries({
        queryKey: [SERVER_UPDATE_QUERY_KEY]
    });

    return {
        isSaved: true
    };
};

export const Component = () => {
    const {
        data: config,
        isPending: isConfigPending,
        isError: isConfigError
    } = useConfiguration();
    const {
        data: languageOptions,
        isPending: isLocalizationOptionsPending,
        isError: isLocalizationOptionsError
    } = useLocalizationOptions();

    const navigation = useNavigation();
    const actionData = useActionData() as
        | (ActionData & { error?: string })
        | undefined;
    const [passkeysValid, setPasskeysValid] = useState(true);
    const isSubmitting = navigation.state === 'submitting';
    const [cachePath, setCachePath] = useState<string | null | undefined>('');
    const [metadataPath, setMetadataPath] = useState<string | null | undefined>(
        ''
    );

    const onCachePathChange = useCallback(
        (event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
            setCachePath(event.target.value);
        },
        []
    );

    const onMetadataPathChange = useCallback(
        (event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
            setMetadataPath(event.target.value);
        },
        []
    );

    const showCachePathPicker = useCallback(() => {
        const picker = new DirectoryBrowser();

        picker.show({
            callback: function (path: string) {
                if (path) {
                    setCachePath(path);
                }

                picker.close();
            },
            validateWriteable: true,
            header: globalize.translate('HeaderSelectServerCachePath'),
            instruction: globalize.translate('HeaderSelectServerCachePathHelp')
        });
    }, []);

    const showMetadataPathPicker = useCallback(() => {
        const picker = new DirectoryBrowser();

        picker.show({
            path: metadataPath,
            callback: function (path: string) {
                if (path) {
                    setMetadataPath(path);
                }

                picker.close();
            },
            validateWriteable: true,
            header: globalize.translate('HeaderSelectMetadataPath'),
            instruction: globalize.translate('HeaderSelectMetadataPathHelp')
        });
    }, [metadataPath]);

    useEffect(() => {
        if (!isConfigPending && !isConfigError) {
            setCachePath(config.CachePath);
            setMetadataPath(config.MetadataPath);
        }
    }, [config, isConfigPending, isConfigError]);

    if (isConfigPending || isLocalizationOptionsPending) {
        return <Loading />;
    }

    return (
        <Page
            id='dashboardGeneralPage'
            title={globalize.translate('General')}
            className='type-interior'
        >
            <Box className='content-primary'>
                {isConfigError || isLocalizationOptionsError ? (
                    <Alert severity='error'>
                        {globalize.translate('SettingsPageLoadError')}
                    </Alert>
                ) : (
                    <Form
                        method='POST'
                        onSubmit={(event) => {
                            if (!passkeysValid) event.preventDefault();
                        }}
                    >
                        <Stack spacing={3}>
                            <Typography variant='h1'>
                                {globalize.translate('Settings')}
                            </Typography>

                            {!isSubmitting && actionData?.error && (
                                <Alert severity='error'>
                                    {globalize.translate(actionData.error)}
                                </Alert>
                            )}

                            {!isSubmitting && actionData?.isSaved && (
                                <Alert severity='success'>
                                    {globalize.translate('SettingsSaved')}
                                </Alert>
                            )}

                            <TextField
                                name='ServerName'
                                label={globalize.translate('LabelServerName')}
                                helperText={globalize.translate(
                                    'LabelServerNameHelp'
                                )}
                                defaultValue={config.ServerName}
                            />

                            <TextField
                                select
                                name='UICulture'
                                label={globalize.translate(
                                    'LabelPreferredDisplayLanguage'
                                )}
                                helperText={
                                    <>
                                        <span>
                                            {globalize.translate(
                                                'LabelDisplayLanguageHelp'
                                            )}
                                        </span>
                                        <Link
                                            href='https://github.com/tesserafin/tesserafin-web'
                                            target='_blank'
                                        >
                                            {globalize.translate(
                                                'LearnHowYouCanContribute'
                                            )}
                                        </Link>
                                    </>
                                }
                                defaultValue={config.UICulture}
                                slotProps={{
                                    formHelperText: { component: Stack }
                                }}
                            >
                                {languageOptions.map((language) => (
                                    <MenuItem
                                        key={language.Name}
                                        value={language.Value || ''}
                                    >
                                        {language.Name}
                                    </MenuItem>
                                ))}
                            </TextField>

                            <Typography variant='h2'>
                                {globalize.translate('HeaderPaths')}
                            </Typography>

                            <TextField
                                name='CachePath'
                                label={globalize.translate('LabelCachePath')}
                                helperText={globalize.translate(
                                    'LabelCachePathHelp'
                                )}
                                value={cachePath}
                                onChange={onCachePathChange}
                                slotProps={{
                                    input: {
                                        endAdornment: (
                                            <InputAdornment position='end'>
                                                <IconButton
                                                    edge='end'
                                                    onClick={
                                                        showCachePathPicker
                                                    }
                                                >
                                                    <Icon name='search' />
                                                </IconButton>
                                            </InputAdornment>
                                        )
                                    }
                                }}
                            />

                            <TextField
                                name={'MetadataPath'}
                                label={globalize.translate('LabelMetadataPath')}
                                helperText={globalize.translate(
                                    'LabelMetadataPathHelp'
                                )}
                                value={metadataPath}
                                onChange={onMetadataPathChange}
                                slotProps={{
                                    input: {
                                        endAdornment: (
                                            <InputAdornment position='end'>
                                                <IconButton
                                                    edge='end'
                                                    onClick={
                                                        showMetadataPathPicker
                                                    }
                                                >
                                                    <Icon name='search' />
                                                </IconButton>
                                            </InputAdornment>
                                        )
                                    }
                                }}
                            />

                            <Typography variant='h2'>
                                {globalize.translate('HeaderServerUpdates')}
                            </Typography>

                            <FormControl>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            name='EnableUpdateCheck'
                                            defaultChecked={
                                                config.EnableUpdateCheck
                                            }
                                        />
                                    }
                                    label={globalize.translate(
                                        'EnableUpdateCheck'
                                    )}
                                />
                                <FormHelperText>
                                    {globalize.translate(
                                        'EnableUpdateCheckHelp'
                                    )}
                                </FormHelperText>
                            </FormControl>

                            <Typography variant='h2'>
                                {globalize.translate('QuickConnect')}
                            </Typography>

                            <FormControl>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            name='QuickConnectAvailable'
                                            defaultChecked={
                                                config.QuickConnectAvailable
                                            }
                                        />
                                    }
                                    label={globalize.translate(
                                        'EnableQuickConnect'
                                    )}
                                />
                            </FormControl>

                            <PasskeySettings
                                enabled={config.PasskeysEnabled === true}
                                rpId={config.PasskeyRelyingPartyId ?? ''}
                                origins={config.PasskeyAllowedOrigins ?? []}
                                onValidityChange={setPasskeysValid}
                            />

                            <Typography variant='h2'>
                                {globalize.translate('HeaderPerformance')}
                            </Typography>

                            <TextField
                                name='LibraryScanFanoutConcurrency'
                                type='number'
                                label={globalize.translate(
                                    'LibraryScanFanoutConcurrency'
                                )}
                                helperText={globalize.translate(
                                    'LibraryScanFanoutConcurrencyHelp'
                                )}
                                defaultValue={
                                    config.LibraryScanFanoutConcurrency || ''
                                }
                                slotProps={{
                                    htmlInput: {
                                        min: 0,
                                        step: 1
                                    }
                                }}
                            />

                            <TextField
                                name='ParallelImageEncodingLimit'
                                type='number'
                                label={globalize.translate(
                                    'LabelParallelImageEncodingLimit'
                                )}
                                helperText={globalize.translate(
                                    'LabelParallelImageEncodingLimitHelp'
                                )}
                                defaultValue={
                                    config.ParallelImageEncodingLimit || ''
                                }
                                slotProps={{
                                    htmlInput: {
                                        min: 0,
                                        step: 1
                                    }
                                }}
                            />

                            <Button
                                type='submit'
                                size='large'
                                disabled={!passkeysValid}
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

Component.displayName = 'SettingsPage';
