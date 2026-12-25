import type { FolderStorageDto } from 'lib/tesserafin-sdk';
import Box from '@mui/material/Box';
import { Progress } from 'ui/components/Progress/Progress';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';
import { getReadableSize } from 'utils/file';

import { StorageType } from '../constants/StorageType';
import { calculateTotal, calculateUsedPercentage } from '../utils/space';

import StorageTypeIcon from './StorageTypeIcon';

interface StorageListItemProps {
    label: string;
    folder?: FolderStorageDto;
}

const getStatusColor = (percent: number) => {
    if (percent >= 90) return 'danger';
    if (percent >= 80) return 'warning';
    return 'success';
};

const getStorageTypeText = (type?: string | null) => {
    if (!type) return undefined;

    if (Object.keys(StorageType).includes(type)) {
        return globalize.translate(`StorageType.${type}`);
    }

    return type;
};

const StorageListItem: FC<StorageListItemProps> = ({ label, folder }) => {
    const readableUsedSpace =
        typeof folder?.UsedSpace === 'undefined' || folder.UsedSpace < 0
            ? '?'
            : getReadableSize(folder.UsedSpace);
    const totalSpace = calculateTotal(folder);
    const readableTotalSpace =
        totalSpace < 0 ? '?' : getReadableSize(totalSpace);
    const usedPercentage = calculateUsedPercentage(folder);
    const statusColor = folder ? getStatusColor(usedPercentage) : 'main';

    return (
        <ListItem>
            <ListItemIcon title={getStorageTypeText(folder?.StorageType)}>
                <StorageTypeIcon type={folder?.StorageType} />
            </ListItemIcon>
            <ListItemText
                primary={
                    <Typography component='span' variant='body2'>
                        {label}
                    </Typography>
                }
                secondary={
                    <>
                        <Typography
                            color='textPrimary'
                            sx={{
                                paddingBottom: 0.5,
                                lineBreak: 'anywhere'
                            }}
                        >
                            {folder ? folder.Path : <Skeleton />}
                        </Typography>
                        <Progress
                            label={label}
                            tone={statusColor}
                            value={folder ? usedPercentage : undefined}
                        />
                        <Box
                            sx={{
                                display: 'flex',
                                flexWrap: 'wrap'
                            }}
                        >
                            <Typography variant='body2' color='textSecondary'>
                                {globalize.translate(
                                    'OnFilesystem',
                                    folder?.DeviceId || '?'
                                )}
                            </Typography>
                            <Typography
                                variant='body2'
                                color='textSecondary'
                                sx={{
                                    flexGrow: 1,
                                    textAlign: 'end'
                                }}
                            >
                                {`${readableUsedSpace} / ${readableTotalSpace}`}
                            </Typography>
                        </Box>
                    </>
                }
                slots={{
                    secondary: 'div'
                }}
            />
        </ListItem>
    );
};

export default StorageListItem;
