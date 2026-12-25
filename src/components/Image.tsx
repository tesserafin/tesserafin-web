import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import React, { type FC } from 'react';

import { Icon } from 'ui/components/Icon/Icon';

import { LoadingSkeleton } from './LoadingSkeleton';

interface ImageProps {
    isLoading: boolean;
    alt?: string;
    url?: string;
    aspectRatio?: number;
}

const Image: FC<ImageProps> = ({
    isLoading,
    alt,
    url,
    aspectRatio = 16 / 9
}) => (
    <Paper
        sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            aspectRatio,
            overflow: 'hidden'
        }}
    >
        <LoadingSkeleton
            isLoading={isLoading}
            variant='rectangular'
            width='100%'
            height='100%'
        >
            {url ? (
                <img src={url} alt={alt} width='100%' />
            ) : (
                <Box
                    sx={{
                        height: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                >
                    <Icon name='image_not_supported' size={48} />
                </Box>
            )}
        </LoadingSkeleton>
    </Paper>
);

export default Image;
