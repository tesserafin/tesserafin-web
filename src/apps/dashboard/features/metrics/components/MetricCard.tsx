import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { useLocale } from 'hooks/useLocale';
import { toDecimalString } from 'utils/number';
import { Icon, type IconName } from 'ui/components/Icon/Icon';

interface Metric {
    label: string;
    value?: number;
}

export interface MetricCardProps {
    metrics: Metric[];
    icon: IconName;
}

const MetricCard: FC<MetricCardProps> = ({ metrics, icon }) => {
    const { dateTimeLocale } = useLocale();

    return (
        <Card
            sx={{
                display: 'flex',
                alignItems: 'center',
                height: '100%'
            }}
        >
            <Stack
                direction='row'
                spacing={2}
                sx={{
                    width: '100%',
                    padding: 2,
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}
            >
                {metrics.map(({ label, value }) => (
                    <Box key={label}>
                        <Typography
                            variant='body2'
                            sx={{
                                color: 'text.secondary'
                            }}
                        >
                            {label}
                        </Typography>
                        <Typography variant='h5' component='div'>
                            {typeof value !== 'undefined' ? (
                                toDecimalString(value, dateTimeLocale)
                            ) : (
                                <Skeleton />
                            )}
                        </Typography>
                    </Box>
                ))}
                <Icon name={icon} size='large' />
            </Stack>
        </Card>
    );
};

export default MetricCard;
