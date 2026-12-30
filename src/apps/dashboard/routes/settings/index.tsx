import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useState } from 'react';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation
} from 'react-router-dom';

import { useLocalizationOptions } from 'apps/dashboard/features/settings/api/useLocalizationOptions';
import { QUERY_KEY as SERVER_UPDATE_QUERY_KEY } from 'apps/dashboard/features/system/api/useServerUpdate';
import DirectoryBrowser from 'components/directorybrowser/directorybrowser';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import {
    QUERY_KEY as CONFIGURATION_QUERY_KEY,
    useConfiguration
} from 'hooks/useConfiguration';
import { useExpertMode } from 'hooks/useExpertMode';
import { QUERY_KEY as SYSTEM_INFO_QUERY_KEY } from 'hooks/useSystemInfo';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getSystemApi } from 'lib/tesserafin-sdk';
import type { ActionData } from 'types/actionData';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';
import { queryClient } from 'utils/query/queryClient';

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const form = await request.formData();
    const text = (name: string) => form.get(name)?.toString().trim() ?? '';

    try {
        const system = getSystemApi(api);
        const { data: config } = await system.getConfiguration();
        await system.updateConfiguration({
            serverConfiguration: {
                ...config,
                ServerName: text('ServerName'),
                UICulture: text('UICulture'),
                CachePath: text('CachePath'),
                MetadataPath: text('MetadataPath'),
                EnableUpdateCheck: form.has('EnableUpdateCheck'),
                QuickConnectAvailable: form.has('QuickConnectAvailable')
            }
        });
    } catch {
        return { isSaved: false };
    }

    await Promise.all(
        [
            CONFIGURATION_QUERY_KEY,
            SYSTEM_INFO_QUERY_KEY,
            SERVER_UPDATE_QUERY_KEY
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
    );

    return { isSaved: true };
};

/** The labels of a folder of the server are names of texts, as those of the other settings below. */
interface FolderFieldProps {
    name: string;
    label: string;
    help: string;
    header: string;
    instruction: string;
    folder?: string | null;
}

const FolderField: FC<FolderFieldProps> = ({
    name,
    label,
    help,
    header,
    instruction,
    folder
}) => {
    const [path, setPath] = useState(folder ?? '');

    const pick = () => {
        const picker = new DirectoryBrowser();
        picker.show({
            path,
            validateWriteable: true,
            header: globalize.translate(header),
            instruction: globalize.translate(instruction),
            callback: (picked: string) => {
                if (picked) setPath(picked);
                picker.close();
            }
        });
    };

    return (
        <TextField
            name={name}
            label={globalize.translate(label)}
            helperText={globalize.translate(help)}
            value={path}
            onChange={(event) => setPath(event.target.value)}
            slotProps={{
                input: {
                    endAdornment: (
                        <InputAdornment position='end'>
                            <IconButton
                                edge='end'
                                aria-label={globalize.translate(header)}
                                onClick={pick}
                            >
                                <Icon name='search' />
                            </IconButton>
                        </InputAdornment>
                    )
                }
            }}
        />
    );
};

const SwitchField: FC<{
    name: string;
    label: string;
    help: string;
    isOn?: boolean;
}> = ({ name, label, help, isOn }) => (
    <FormControl>
        <FormControlLabel
            label={globalize.translate(label)}
            control={<Switch name={name} defaultChecked={isOn} />}
        />
        <FormHelperText>{globalize.translate(help)}</FormHelperText>
    </FormControl>
);

export const Component = () => {
    const config = useConfiguration();
    const languages = useLocalizationOptions();
    const [isExpert] = useExpertMode();
    const navigation = useNavigation();
    const actionData = useActionData() as ActionData | undefined;
    const isSubmitting = navigation.state === 'submitting';

    if (config.isPending || languages.isPending) {
        return <Loading />;
    }

    const title = globalize.translate('General');

    return (
        <Page id='dashboardGeneralPage' title={title} className='type-interior'>
            <Box className='content-primary'>
                {config.isError || languages.isError ? (
                    <Alert severity='error'>
                        {globalize.translate('SettingsPageLoadError')}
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
                                            : 'GeneralSaveError'
                                    )}
                                </Alert>
                            )}

                            <TextField
                                name='ServerName'
                                label={globalize.translate('LabelServerName')}
                                helperText={globalize.translate(
                                    'LabelServerNameHelp'
                                )}
                                defaultValue={config.data.ServerName}
                            />

                            <TextField
                                select
                                name='UICulture'
                                label={globalize.translate(
                                    'LabelServerLanguage'
                                )}
                                helperText={globalize.translate(
                                    'LabelServerLanguageHelp'
                                )}
                                defaultValue={config.data.UICulture}
                            >
                                {languages.data.map((language) => (
                                    <MenuItem
                                        key={language.Name}
                                        value={language.Value || ''}
                                    >
                                        {language.Name}
                                    </MenuItem>
                                ))}
                            </TextField>

                            {/* Hidden, these fields still give their value back to the server. */}
                            <Stack
                                spacing={3}
                                sx={isExpert ? undefined : { display: 'none' }}
                            >
                                <FolderField
                                    name='CachePath'
                                    label='LabelCachePath'
                                    help='LabelCachePathHelp'
                                    header='HeaderSelectServerCachePath'
                                    instruction='HeaderSelectServerCachePathHelp'
                                    folder={config.data.CachePath}
                                />
                                <FolderField
                                    name='MetadataPath'
                                    label='LabelMetadataPath'
                                    help='LabelMetadataPathHelp'
                                    header='HeaderSelectMetadataPath'
                                    instruction='HeaderSelectMetadataPathHelp'
                                    folder={config.data.MetadataPath}
                                />
                                <SwitchField
                                    name='EnableUpdateCheck'
                                    label='EnableUpdateCheck'
                                    help='EnableUpdateCheckHelp'
                                    isOn={config.data.EnableUpdateCheck}
                                />
                                <SwitchField
                                    name='QuickConnectAvailable'
                                    label='EnableQuickConnect'
                                    help='EnableQuickConnectHelp'
                                    isOn={config.data.QuickConnectAvailable}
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

Component.displayName = 'SettingsPage';
