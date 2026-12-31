import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { format } from 'date-fns/format';
import { parseISO } from 'date-fns/parseISO';
import {
    type MRT_ColumnDef,
    useMaterialReactTable
} from 'material-react-table';
import React, { useMemo, useState } from 'react';

import { ShownOnceDialog } from 'apps/dashboard/components/ShownOnceDialog';
import TablePage, {
    DEFAULT_TABLE_OPTIONS
} from 'apps/dashboard/components/table/TablePage';
import { withTableTheme } from 'apps/dashboard/components/table/withTableTheme';
import {
    useCreateWebhook,
    useDeleteWebhook,
    useTestWebhook,
    useWebhooks
} from 'apps/dashboard/features/webhooks/api/useWebhooks';
import { CreateWebhookDialog } from 'apps/dashboard/features/webhooks/components/CreateWebhookDialog';
import ConfirmDialog from 'components/ConfirmDialog';
import toast from 'components/toast/toast';
import { useLocale } from 'hooks/useLocale';
import globalize from 'lib/globalize';
import type { WebhookDelivery, WebhookInfo } from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

/** How a message went, in words. */
const describe = ({ Succeeded, StatusCode }: WebhookDelivery) => {
    if (Succeeded) return globalize.translate('WebhookReceived');
    return StatusCode
        ? globalize.translate('WebhookRefused', StatusCode)
        : globalize.translate('WebhookUnanswered');
};

const WebhooksPage = () => {
    const { dateFnsLocale } = useLocale();
    const { data: webhooks = [], isLoading, isError } = useWebhooks();
    const createWebhook = useCreateWebhook();
    const testWebhook = useTestWebhook();
    const deleteWebhook = useDeleteWebhook();
    const [isCreating, setIsCreating] = useState(false);
    const [toDelete, setToDelete] = useState<WebhookInfo>();

    const columns = useMemo<MRT_ColumnDef<WebhookInfo>[]>(
        () => [
            {
                id: 'Name',
                accessorKey: 'Name',
                header: globalize.translate('HeaderApp')
            },
            {
                id: 'Url',
                accessorKey: 'Url',
                header: globalize.translate('LabelWebhookAddress'),
                size: 380,
                muiTableBodyCellProps: { sx: { overflowWrap: 'anywhere' } }
            },
            {
                id: 'LastDelivery',
                accessorFn: ({ LastDelivery }) =>
                    LastDelivery?.Date
                        ? `${format(parseISO(LastDelivery.Date), 'Pp', { locale: dateFnsLocale })} · ${describe(LastDelivery)}`
                        : globalize.translate('WebhookNothingSent'),
                header: globalize.translate('HeaderLastMessage')
            }
        ],
        [dateFnsLocale]
    );

    const table = useMaterialReactTable({
        ...DEFAULT_TABLE_OPTIONS,
        columns,
        data: webhooks,
        state: { isLoading },
        enableRowActions: true,
        positionActionsColumn: 'last',
        displayColumnDefOptions: {
            'mrt-row-actions': { header: '', size: 100 }
        },
        renderTopToolbarCustomActions: () => (
            <Button
                startIcon={<Icon name='add' />}
                onClick={() => setIsCreating(true)}
            >
                {globalize.translate('HeaderNewWebhook')}
            </Button>
        ),
        renderRowActions: ({ row: { original } }) => (
            <Box sx={{ display: 'flex' }}>
                <Tooltip title={globalize.translate('ButtonTryWebhook')}>
                    <IconButton
                        disabled={testWebhook.isPending}
                        onClick={() =>
                            testWebhook.mutate(original.Id!, {
                                onSuccess: (delivery) =>
                                    toast(describe(delivery)),
                                onError: () =>
                                    toast(globalize.translate('ErrorDefault'))
                            })
                        }
                    >
                        <Icon name='send' />
                    </IconButton>
                </Tooltip>
                <Tooltip title={globalize.translate('Delete')}>
                    <IconButton
                        color='error'
                        onClick={() => setToDelete(original)}
                    >
                        <Icon name='delete' />
                    </IconButton>
                </Tooltip>
            </Box>
        )
    });

    return (
        <>
            <ConfirmDialog
                open={!!toDelete}
                title={globalize.translate('HeaderDeleteWebhook')}
                text={globalize.translate(
                    'MessageDeleteWebhook',
                    toDelete?.Name ?? ''
                )}
                confirmButtonColor='error'
                confirmButtonText={globalize.translate('Delete')}
                onConfirm={() =>
                    deleteWebhook.mutate(toDelete!.Id!, {
                        onError: () =>
                            toast(globalize.translate('ErrorDefault')),
                        onSettled: () => setToDelete(undefined)
                    })
                }
                onCancel={() => setToDelete(undefined)}
            />
            {isCreating && (
                <CreateWebhookDialog
                    isPending={createWebhook.isPending}
                    refusedUrl={
                        createWebhook.isError
                            ? createWebhook.variables.Url
                            : undefined
                    }
                    onCreate={(webhook) =>
                        createWebhook.mutate(webhook, {
                            onSuccess: () => setIsCreating(false)
                        })
                    }
                    onClose={() => {
                        setIsCreating(false);
                        createWebhook.reset();
                    }}
                />
            )}
            <ShownOnceDialog
                title={globalize.translate('HeaderNewWebhook')}
                text={globalize.translate('MessageNewWebhook')}
                label={globalize.translate('LabelWebhookKey')}
                value={createWebhook.data?.Secret}
                onClose={createWebhook.reset}
            />
            <TablePage
                id='webhooksPage'
                title={globalize.translate('HeaderWebhooks')}
                subtitle={globalize.translate('HeaderWebhooksHelp')}
                className='type-interior'
                table={table}
                isError={isError}
                errorMessage={globalize.translate('WebhooksLoadError')}
            />
        </>
    );
};

export const Component = withTableTheme(WebhooksPage);
Component.displayName = 'WebhooksPage';
