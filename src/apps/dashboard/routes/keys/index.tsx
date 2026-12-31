import type { AuthenticationInfo } from 'lib/tesserafin-sdk';
import type { ApiKeyAccess } from 'lib/tesserafin-sdk/generated/models';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { parseISO } from 'date-fns/parseISO';
import {
    type MRT_ColumnDef,
    useMaterialReactTable
} from 'material-react-table';
import React, { useCallback, useMemo, useState } from 'react';

import DateTimeCell from 'apps/dashboard/components/table/DateTimeCell';
import TablePage, {
    DEFAULT_TABLE_OPTIONS
} from 'apps/dashboard/components/table/TablePage';
import { withTableTheme } from 'apps/dashboard/components/table/withTableTheme';
import { useApiKeys } from 'apps/dashboard/features/keys/api/useApiKeys';
import { useRevokeKey } from 'apps/dashboard/features/keys/api/useRevokeKey';
import { useCreateKey } from 'apps/dashboard/features/keys/api/useCreateKey';
import { CreateKeyDialog } from 'apps/dashboard/features/keys/components/CreateKeyDialog';
import { NewKeyDialog } from 'apps/dashboard/features/keys/components/NewKeyDialog';
import { ACCESS_NAMES } from 'apps/dashboard/features/keys/constants/accessNames';
import globalize from 'lib/globalize';
import ConfirmDialog from 'components/ConfirmDialog';
import { Icon } from 'ui/components/Icon/Icon';

const ApiKeysPage = () => {
    const [isCreateApiKeyPromptOpen, setIsCreateApiKeyPromptOpen] =
        useState(false);
    const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
    const [apiKeyToDelete, setApiKeyToDelete] = useState<number>();
    const [newKey, setNewKey] = useState<AuthenticationInfo>();
    const { data, isLoading, isError } = useApiKeys();
    const keys = useMemo(() => data?.Items || [], [data]);
    const revokeKey = useRevokeKey();
    const createKey = useCreateKey();

    const columns = useMemo<MRT_ColumnDef<AuthenticationInfo>[]>(
        () => [
            {
                id: 'AppName',
                accessorKey: 'AppName',
                header: globalize.translate('HeaderApp')
            },
            {
                id: 'Access',
                accessorFn: ({ Access }) =>
                    Access && globalize.translate(ACCESS_NAMES[Access]),
                header: globalize.translate('ApiKeyOpens')
            },
            {
                id: 'DateIssued',
                accessorFn: (item) =>
                    item.DateCreated ? parseISO(item.DateCreated) : undefined,
                Cell: DateTimeCell,
                header: globalize.translate('HeaderDateIssued'),
                filterVariant: 'datetime-range'
            }
        ],
        []
    );

    const table = useMaterialReactTable({
        ...DEFAULT_TABLE_OPTIONS,

        columns,
        data: keys,

        state: {
            isLoading
        },

        // Enable (delete) row actions
        enableRowActions: true,
        positionActionsColumn: 'last',
        displayColumnDefOptions: {
            'mrt-row-actions': {
                header: '',
                size: 25
            }
        },

        renderTopToolbarCustomActions: () => (
            <Button startIcon={<Icon name='add' />} onClick={showNewKeyPopup}>
                {globalize.translate('HeaderNewApiKey')}
            </Button>
        ),

        renderRowActions: ({ row }) => {
            return (
                <Box sx={{ display: 'flex' }}>
                    <Tooltip title={globalize.translate('ButtonRevoke')}>
                        <IconButton
                            color='error'
                            onClick={() =>
                                row.original.Id != null &&
                                onRevokeKey(row.original.Id)
                            }
                        >
                            <Icon name='delete' />
                        </IconButton>
                    </Tooltip>
                </Box>
            );
        }
    });

    const onRevokeKey = useCallback((id: number) => {
        setApiKeyToDelete(id);
        setIsConfirmDeleteOpen(true);
    }, []);

    const showNewKeyPopup = useCallback(() => {
        setIsCreateApiKeyPromptOpen(true);
    }, []);

    const onCreateApiKeyPromptClose = useCallback(() => {
        setIsCreateApiKeyPromptOpen(false);
    }, []);

    const onConfirmDelete = useCallback(() => {
        if (apiKeyToDelete === undefined) return;
        revokeKey.mutate(
            {
                id: apiKeyToDelete
            },
            {
                onSettled: () => {
                    setApiKeyToDelete(undefined);
                    setIsConfirmDeleteOpen(false);
                }
            }
        );
    }, [revokeKey, apiKeyToDelete]);

    const onConfirmDeleteCancel = useCallback(() => {
        setApiKeyToDelete(undefined);
        setIsConfirmDeleteOpen(false);
    }, []);

    const onConfirmCreate = useCallback(
        (app: string, access: ApiKeyAccess) => {
            createKey.mutate(
                { app, access },
                {
                    onSuccess: setNewKey,
                    onSettled: () => {
                        setIsCreateApiKeyPromptOpen(false);
                    }
                }
            );
        },
        [createKey]
    );

    const onNewKeyClose = useCallback(() => {
        setNewKey(undefined);
    }, []);

    return (
        <>
            <ConfirmDialog
                open={isConfirmDeleteOpen}
                title={globalize.translate('HeaderConfirmRevokeApiKey')}
                text={globalize.translate('MessageConfirmRevokeApiKey')}
                confirmButtonColor='error'
                confirmButtonText={globalize.translate('Delete')}
                onConfirm={onConfirmDelete}
                onCancel={onConfirmDeleteCancel}
            />
            {isCreateApiKeyPromptOpen && (
                <CreateKeyDialog
                    onCreate={onConfirmCreate}
                    onClose={onCreateApiKeyPromptClose}
                />
            )}
            <NewKeyDialog newKey={newKey} onClose={onNewKeyClose} />
            <TablePage
                id='apiKeysPage'
                title={globalize.translate('HeaderApiKeys')}
                subtitle={globalize.translate('HeaderApiKeysHelp')}
                className='type-interior'
                table={table}
                isError={isError}
                errorMessage={globalize.translate('ApiKeysLoadError')}
            />
        </>
    );
};

export const Component = withTableTheme(ApiKeysPage);
Component.displayName = 'ApiKeysPage';
