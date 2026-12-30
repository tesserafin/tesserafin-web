import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React from 'react';

import { useServerLogs } from 'apps/dashboard/features/logs/api/useServerLogs';
import LogItemList from 'apps/dashboard/features/logs/components/LogItemList';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

export const Component = () => {
    const { data: logs } = useServerLogs();

    if (!logs) {
        return <Loading />;
    }

    const title = globalize.translate('TabLogs');

    return (
        <Page id='logPage' title={title} className='type-interior'>
            <Box className='content-primary'>
                <Typography variant='h1'>{title}</Typography>
                <Box className='serverLogs readOnlyContent' sx={{ mt: 3 }}>
                    <LogItemList logs={logs} />
                </Box>
            </Box>
        </Page>
    );
};

Component.displayName = 'LogsPage';
