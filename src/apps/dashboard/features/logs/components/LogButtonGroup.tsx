import React from 'react';
import Button from 'ui/components/Button/Button';
import Stack from '@mui/material/Stack';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

interface LogButtonGroupProps {
    copyToClipboard: () => void;
    downloadFile: () => void;
    toggleWatchMode: () => void;
    isWatchModeEnabled: boolean;
}

const LogButtonGroup = ({
    copyToClipboard,
    downloadFile,
    toggleWatchMode,
    isWatchModeEnabled
}: LogButtonGroupProps) => (
    <Stack direction='row' spacing={1} sx={{ mt: 2 }}>
        <Button
            variant='outlined'
            startIcon={<Icon name='content_copy' />}
            onClick={copyToClipboard}
        >
            {globalize.translate('Copy')}
        </Button>
        <Button
            variant='outlined'
            startIcon={<Icon name='download' />}
            onClick={downloadFile}
        >
            {globalize.translate('Download')}
        </Button>
        <Button
            variant='outlined'
            startIcon={
                isWatchModeEnabled ? (
                    <Icon name='visibility_off' />
                ) : (
                    <Icon name='visibility' />
                )
            }
            onClick={toggleWatchMode}
        >
            {isWatchModeEnabled
                ? globalize.translate('Unwatch')
                : globalize.translate('Watch')}
        </Button>
    </Stack>
);

export default LogButtonGroup;
