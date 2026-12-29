import React, { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Page from 'components/Page';
import globalize from 'lib/globalize';
import Stack from '@mui/material/Stack';
import Loading from 'components/loading/LoadingComponent';
import MenuItem from '@mui/material/MenuItem';
import Checkbox from '@mui/material/Checkbox';
import FormHelperText from '@mui/material/FormHelperText';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import DirectoryBrowser from 'components/directorybrowser/directorybrowser';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import Alert from '@mui/material/Alert';
import Button from 'ui/components/Button/Button';
import {
    type ActionFunctionArgs,
    Form,
    useActionData,
    useNavigation,
    useSubmit
} from 'react-router-dom';
import { QUERY_KEY, useNamedConfiguration } from 'hooks/useNamedConfiguration';
import type { EncodingOptions } from 'lib/tesserafin-sdk';
import { HardwareAccelerationType } from 'lib/tesserafin-sdk';
import { ServerConnections } from 'lib/serverConnections';
import { getSystemApi } from 'lib/tesserafin-sdk';
import { queryClient } from 'utils/query/queryClient';
import { ActionData } from 'types/actionData';
import { Icon } from 'ui/components/Icon/Icon';

import { useExpertMode } from 'hooks/useExpertMode';

const CONFIG_KEY = 'encoding';

const PRESETS = [
    'veryslow',
    'slower',
    'slow',
    'medium',
    'fast',
    'faster',
    'veryfast',
    'superfast',
    'ultrafast'
];

const THREAD_COUNTS = Array.from({ length: 16 }, (_, index) => index + 1);

const QUALITY = { htmlInput: { min: 0, max: 51, step: 1 } };

const pickerButton = (onClick: () => void) => ({
    input: {
        endAdornment: (
            <InputAdornment position='end'>
                <IconButton
                    edge='end'
                    aria-label={globalize.translate('Browse')}
                    onClick={onClick}
                >
                    <Icon name='search' />
                </IconButton>
            </InputAdornment>
        )
    }
});

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const data = (await request.json()) as EncodingOptions;

    await getSystemApi(api).updateNamedConfiguration({
        key: CONFIG_KEY,
        body: data
    });

    void queryClient.invalidateQueries({
        queryKey: [QUERY_KEY, CONFIG_KEY]
    });

    return {
        isSaved: true
    };
};

interface ExpertFieldsProps {
    config: EncodingOptions;
    onConfigChange: React.ChangeEventHandler<
        HTMLInputElement | HTMLTextAreaElement
    >;
    showTranscodingPathPicker: () => void;
    showFallbackFontPathPicker: () => void;
}

/** What the server chooses well by itself. */
const ExpertFields = ({
    config,
    onConfigChange,
    showTranscodingPathPicker,
    showFallbackFontPathPicker
}: ExpertFieldsProps) => {
    const backend =
        config.HardwareAccelerationType || HardwareAccelerationType.None;
    const usesCard = config.EnableHardwareEncoding ?? true;

    return (
        <>
            {usesCard && (
                <TextField
                    name='HardwareAccelerationType'
                    select
                    label={globalize.translate('LabelHardwareAccelerationType')}
                    value={backend}
                    onChange={onConfigChange}
                    helperText={globalize.translate('GraphicsCardAccessHelp')}
                >
                    <MenuItem value='none'>
                        {globalize.translate('Auto')}
                    </MenuItem>
                    <MenuItem value='amf'>AMD AMF</MenuItem>
                    <MenuItem value='nvenc'>Nvidia NVENC</MenuItem>
                    <MenuItem value='qsv'>Intel Quicksync (QSV)</MenuItem>
                    <MenuItem value='vaapi'>
                        Video Acceleration API (VAAPI)
                    </MenuItem>
                    <MenuItem value='rkmpp'>Rockchip MPP (RKMPP)</MenuItem>
                    <MenuItem value='videotoolbox'>Apple VideoToolBox</MenuItem>
                    <MenuItem value='v4l2m2m'>Video4Linux2 (V4L2)</MenuItem>
                </TextField>
            )}

            {usesCard && backend === 'vaapi' && (
                <TextField
                    name='VaapiDevice'
                    label={globalize.translate('LabelVaapiDevice')}
                    value={config.VaapiDevice ?? ''}
                    onChange={onConfigChange}
                    helperText={globalize.translate('LabelVaapiDeviceHelp')}
                />
            )}

            {usesCard && backend === 'qsv' && (
                <TextField
                    name='QsvDevice'
                    label={globalize.translate('LabelQsvDevice')}
                    value={config.QsvDevice ?? ''}
                    onChange={onConfigChange}
                    helperText={globalize.translate('LabelQsvDeviceHelp')}
                />
            )}

            <TextField
                name='EncodingThreadCount'
                select
                value={config.EncodingThreadCount ?? -1}
                onChange={onConfigChange}
                label={globalize.translate('LabelTranscodingThreadCount')}
                helperText={globalize.translate(
                    'LabelTranscodingThreadCountHelp'
                )}
            >
                <MenuItem value='-1'>{globalize.translate('Auto')}</MenuItem>
                {THREAD_COUNTS.map((count) => (
                    <MenuItem key={count} value={count}>
                        {count}
                    </MenuItem>
                ))}
                <MenuItem value='0'>
                    {globalize.translate('OptionMax')}
                </MenuItem>
            </TextField>

            <TextField
                name='TranscodingTempPath'
                value={config.TranscodingTempPath ?? ''}
                onChange={onConfigChange}
                label={globalize.translate('LabelTranscodePath')}
                helperText={globalize.translate('LabelTranscodingTempPathHelp')}
                slotProps={pickerButton(showTranscodingPathPicker)}
            />

            <TextField
                name='FallbackFontPath'
                value={config.FallbackFontPath ?? ''}
                onChange={onConfigChange}
                label={globalize.translate('LabelFallbackFontPath')}
                helperText={globalize.translate('FallbackFontPathHelp')}
                slotProps={pickerButton(showFallbackFontPathPicker)}
            />

            <TextField
                name='EncoderPreset'
                select
                value={config.EncoderPreset ?? 'auto'}
                onChange={onConfigChange}
                label={globalize.translate('LabelEncoderPreset')}
                helperText={globalize.translate('EncoderPresetHelp')}
            >
                <MenuItem value='auto'>{globalize.translate('Auto')}</MenuItem>
                {PRESETS.map((preset) => (
                    <MenuItem key={preset} value={preset}>
                        {preset}
                    </MenuItem>
                ))}
            </TextField>

            <TextField
                name='H265Crf'
                required
                value={config.H265Crf ?? ''}
                onChange={onConfigChange}
                label={globalize.translate('LabelH265Crf')}
                type='number'
                slotProps={QUALITY}
            />

            <TextField
                name='H264Crf'
                required
                value={config.H264Crf ?? ''}
                onChange={onConfigChange}
                label={globalize.translate('LabelH264Crf')}
                helperText={globalize.translate('H264CrfHelp')}
                type='number'
                slotProps={QUALITY}
            />
        </>
    );
};

export const Component = () => {
    const {
        data: initialConfig,
        isPending,
        isError
    } = useNamedConfiguration<EncodingOptions>(CONFIG_KEY);
    const [config, setConfig] = useState<EncodingOptions | null>(null);
    const [isExpert] = useExpertMode();
    const navigation = useNavigation();
    const actionData = useActionData() as ActionData | undefined;
    const submit = useSubmit();
    const isSubmitting = navigation.state === 'submitting';

    useEffect(() => {
        if (initialConfig && config == null) {
            setConfig(initialConfig);
        }
    }, [initialConfig, config]);

    const onConfigChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setConfig({ ...config, [e.target.name]: e.target.value });
        },
        [config]
    );

    const onCheckboxChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            setConfig({ ...config, [e.target.name]: e.target.checked });
        },
        [config]
    );

    const onSubmit = useCallback(
        (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            if (config) {
                submit(
                    { ...config },
                    { method: 'post', encType: 'application/json' }
                );
            }
        },
        [config, submit]
    );

    const showTranscodingPathPicker = useCallback(() => {
        const picker = new DirectoryBrowser();

        picker.show({
            callback: (path: string) => {
                setConfig({ ...config, TranscodingTempPath: path });
                picker.close();
            },
            validateWriteable: true,
            header: globalize.translate('HeaderSelectTranscodingPath'),
            instruction: globalize.translate('HeaderSelectTranscodingPathHelp')
        });
    }, [config]);

    const showFallbackFontPathPicker = useCallback(() => {
        const picker = new DirectoryBrowser();

        picker.show({
            callback: (path: string) => {
                setConfig({ ...config, FallbackFontPath: path });
                picker.close();
            },
            header: globalize.translate('HeaderSelectFallbackFontPath'),
            instruction: globalize.translate('HeaderSelectFallbackFontPathHelp')
        });
    }, [config]);

    if (isPending || (!config && !isError)) return <Loading />;

    return (
        <Page
            id='encodingSettingsPage'
            className='type-interior'
            title={globalize.translate('TitlePlayback')}
        >
            <Box className='content-primary'>
                {isError || !config ? (
                    <Alert severity='error'>
                        {globalize.translate('TranscodingLoadError')}
                    </Alert>
                ) : (
                    <Form method='POST' onSubmit={onSubmit}>
                        <Stack spacing={3}>
                            <Typography variant='h1'>
                                {globalize.translate('Transcoding')}
                            </Typography>

                            {!isSubmitting && actionData?.isSaved && (
                                <Alert severity='success'>
                                    {globalize.translate('SettingsSaved')}
                                </Alert>
                            )}

                            <FormControl>
                                <FormControlLabel
                                    label={globalize.translate(
                                        'UseGraphicsCard'
                                    )}
                                    control={
                                        <Checkbox
                                            name='EnableHardwareEncoding'
                                            checked={
                                                config.EnableHardwareEncoding ??
                                                true
                                            }
                                            onChange={onCheckboxChange}
                                        />
                                    }
                                />
                                <FormHelperText>
                                    {globalize.translate('UseGraphicsCardHelp')}
                                </FormHelperText>
                            </FormControl>

                            {isExpert && (
                                <ExpertFields
                                    config={config}
                                    onConfigChange={onConfigChange}
                                    showTranscodingPathPicker={
                                        showTranscodingPathPicker
                                    }
                                    showFallbackFontPathPicker={
                                        showFallbackFontPathPicker
                                    }
                                />
                            )}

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

Component.displayName = 'TranscodingPage';
