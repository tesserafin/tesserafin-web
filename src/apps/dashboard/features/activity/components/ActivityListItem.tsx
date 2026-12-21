import React, { useMemo } from 'react';
import { type ActivityLogEntry, LogLevel } from 'lib/tesserafin-sdk';
import Notifications from '@mui/icons-material/Notifications';
import Avatar from '@mui/material/Avatar';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { formatRelative } from 'date-fns/formatRelative';
import { getLocale } from 'utils/dateFnsLocale';
import Stack from '@mui/material/Stack';
import getLogLevelColor from '../utils/getLogLevelColor';
import ListItemLink from 'components/ListItemLink';

type ActivityListItemProps = {
    item: ActivityLogEntry;
    displayShortOverview: boolean;
    to: string;
};

const ActivityListItem = ({
    item,
    displayShortOverview,
    to
}: ActivityListItemProps) => {
    const relativeDate = useMemo(() => {
        if (item.Date) {
            return formatRelative(Date.parse(item.Date), Date.now(), {
                locale: getLocale()
            });
        } else {
            return 'N/A';
        }
    }, [item]);

    return (
        <ListItem disablePadding>
            <ListItemLink to={to}>
                <ListItemAvatar>
                    <Avatar
                        sx={{
                            bgcolor:
                                getLogLevelColor(
                                    item.Severity || LogLevel.Information
                                ) + '.main'
                        }}
                    >
                        <Notifications sx={{ color: '#fff' }} />
                    </Avatar>
                </ListItemAvatar>

                <ListItemText
                    primary={
                        <Typography sx={{ whiteSpace: 'pre-wrap' }}>
                            {item.Name}
                        </Typography>
                    }
                    secondary={
                        <Stack>
                            <Typography
                                variant='body1'
                                sx={{
                                    color: 'text.secondary',
                                    textOverflow: 'ellipsis',
                                    overflow: 'hidden'
                                }}
                            >
                                {relativeDate}
                            </Typography>
                            {displayShortOverview && (
                                <Typography
                                    variant='body1'
                                    sx={{
                                        color: 'text.secondary',
                                        textOverflow: 'ellipsis',
                                        overflow: 'hidden'
                                    }}
                                >
                                    {item.ShortOverview}
                                </Typography>
                            )}
                        </Stack>
                    }
                    disableTypography
                />
            </ListItemLink>
        </ListItem>
    );
};

export default ActivityListItem;
