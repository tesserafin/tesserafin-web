import IconButton from '@mui/material/IconButton';
import React from 'react';
import { Link } from 'react-router-dom';

import type { ActivityLogEntryCell } from 'apps/dashboard/features/activity/types/ActivityLogEntryCell';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

const ActionsCell = ({ row }: ActivityLogEntryCell) =>
    row.original.ItemId ? (
        <IconButton
            size='large'
            title={globalize.translate('LabelMediaDetails')}
            component={Link}
            to={`/details?id=${row.original.ItemId}`}
        >
            <Icon name='perm_media' size='inherit' />
        </IconButton>
    ) : undefined;

export default ActionsCell;
