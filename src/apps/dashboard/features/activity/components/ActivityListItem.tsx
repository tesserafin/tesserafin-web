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
import getLogLevelTone from '../utils/getLogLevelTone';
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

    const tone = getLogLevelTone(item.Severity || LogLevel.Information);
    const color = tone === 'danger' ? 'error' : (tone ?? 'info');

    return (
        <ListItem disablePadding>
            <ListItemLink to={to}>
                <ListItemAvatar>
                    <Avatar
                        sx={{
                            bgcolor: `${color}.main`,
                            color: `${color}.contrastText`
                        }}
                    >
                        <Notifications />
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
