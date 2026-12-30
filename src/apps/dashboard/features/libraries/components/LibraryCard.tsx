import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    getItemImageUrl,
    ImageType,
    type VirtualFolderInfo
} from 'lib/tesserafin-sdk';
import BaseCard from 'apps/dashboard/components/BaseCard';
import getCollectionTypeOptions from '../utils/collectionTypeOptions';
import globalize from 'lib/globalize';
import { getLibraryIcon } from 'utils/image';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import imageeditor from 'components/imageeditor/imageeditor';
import { ServerConnections } from 'lib/serverConnections';
import InputDialog from 'components/InputDialog';
import { useRenameVirtualFolder } from '../api/useRenameVirtualFolder';
import RefreshDialog from 'components/refreshdialog/refreshdialog';
import ConfirmDialog from 'components/ConfirmDialog';
import { useRemoveVirtualFolder } from '../api/useRemoveVirtualFolder';
import { useApi } from 'hooks/useApi';
import dom from 'utils/dom';
import { invalidateVirtualFolders } from '../api/invalidateVirtualFolders';
import { Icon } from 'ui/components/Icon/Icon';
import { LibraryDialog } from './LibraryDialog';

type LibraryCardProps = {
    virtualFolder: VirtualFolderInfo;
};

const LibraryCard = ({ virtualFolder }: LibraryCardProps) => {
    const { api, user } = useApi();
    const actionRef = useRef<HTMLButtonElement | null>(null);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isRenameLibraryDialogOpen, setIsRenameLibraryDialogOpen] =
        useState(false);
    const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] =
        useState(false);
    const renameVirtualFolder = useRenameVirtualFolder();
    const removeVirtualFolder = useRemoveVirtualFolder();

    const imageUrl = useMemo(() => {
        if (virtualFolder.PrimaryImageItemId && virtualFolder.ItemId && api) {
            const dpr = window?.devicePixelRatio || 1;
            return getItemImageUrl(
                api,
                virtualFolder.ItemId,
                ImageType.Primary,
                {
                    maxWidth: Math.round(dom.getScreenWidth() * dpr * 0.4)
                }
            );
        }
    }, [api, virtualFolder]);

    const typeName =
        getCollectionTypeOptions().filter(function (t) {
            return t.value == virtualFolder.CollectionType;
        })[0]?.name || globalize.translate('Other');

    const openRenameDialog = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);
        setIsRenameLibraryDialogOpen(true);
    }, []);

    const hideRenameLibraryDialog = useCallback(() => {
        setIsRenameLibraryDialogOpen(false);
    }, []);

    const onMenuClose = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);
    }, []);

    const onActionClick = useCallback(() => {
        setAnchorEl(actionRef.current);
        setIsMenuOpen(true);
    }, []);

    const renameLibrary = useCallback(
        (newName: string) => {
            if (virtualFolder.Name) {
                renameVirtualFolder.mutate(
                    {
                        refreshLibrary: true,
                        newName: newName,
                        name: virtualFolder.Name
                    },
                    {
                        onSettled: () => {
                            hideRenameLibraryDialog();
                        }
                    }
                );
            }
        },
        [renameVirtualFolder, virtualFolder, hideRenameLibraryDialog]
    );

    const showRefreshDialog = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);

        void new RefreshDialog({
            itemIds: [virtualFolder.ItemId],
            serverId: ServerConnections.currentApiClient()?.serverId(),
            mode: 'scan'
        }).show();
    }, [virtualFolder]);

    const showLibraryDialog = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);
        setIsEditing(true);
    }, []);

    const showImageEditor = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);

        void imageeditor
            .show({
                itemId: virtualFolder.ItemId,
                serverId: ServerConnections.currentApiClient()?.serverId()
            })
            .then(() => {
                invalidateVirtualFolders(user);
            })
            .catch(() => {
                /* pop up closed */
            });
    }, [user, virtualFolder]);

    const showDeleteLibraryDialog = useCallback(() => {
        setAnchorEl(null);
        setIsMenuOpen(false);
        setIsConfirmDeleteDialogOpen(true);
    }, []);

    const onCancelDeleteLibrary = useCallback(() => {
        setIsConfirmDeleteDialogOpen(false);
    }, []);

    const onConfirmDeleteLibrary = useCallback(() => {
        if (virtualFolder.Name) {
            removeVirtualFolder.mutate(
                {
                    name: virtualFolder.Name,
                    refreshLibrary: true
                },
                {
                    onSettled: () => {
                        setIsConfirmDeleteDialogOpen(false);
                    }
                }
            );
        }
    }, [virtualFolder, removeVirtualFolder]);

    return (
        <>
            {isEditing && api && (
                <LibraryDialog
                    api={api}
                    library={virtualFolder}
                    onClose={() => setIsEditing(false)}
                    onSaved={() => {
                        setIsEditing(false);
                        invalidateVirtualFolders(user, virtualFolder);
                    }}
                />
            )}
            <InputDialog
                title={globalize.translate('ButtonRename')}
                open={isRenameLibraryDialogOpen}
                onClose={hideRenameLibraryDialog}
                label={globalize.translate('LabelNewName')}
                helperText={globalize.translate('MessageRenameMediaFolder')}
                initialText={virtualFolder.Name || ''}
                confirmButtonText={globalize.translate('ButtonRename')}
                onConfirm={renameLibrary}
            />

            <ConfirmDialog
                open={isConfirmDeleteDialogOpen}
                title={globalize.translate('HeaderRemoveMediaFolder')}
                text={
                    globalize.translate(
                        'MessageAreYouSureYouWishToRemoveMediaFolder'
                    ) +
                    '\n\n' +
                    globalize.translate(
                        'MessageTheFollowingLocationWillBeRemovedFromLibrary'
                    ) +
                    '\n\n' +
                    virtualFolder.Locations?.join('\n')
                }
                confirmButtonText={globalize.translate('Delete')}
                confirmButtonColor='error'
                onConfirm={onConfirmDeleteLibrary}
                onCancel={onCancelDeleteLibrary}
            />

            <BaseCard
                title={virtualFolder.Name || ''}
                text={typeName}
                image={imageUrl}
                icon={
                    <Icon
                        name={getLibraryIcon(virtualFolder.CollectionType)}
                        size={70}
                    />
                }
                action={true}
                actionRef={actionRef}
                onActionClick={onActionClick}
                onClick={showLibraryDialog}
                height={260}
            />
            <Menu anchorEl={anchorEl} open={isMenuOpen} onClose={onMenuClose}>
                <MenuItem onClick={showImageEditor}>
                    <ListItemIcon>
                        <Icon name='image' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('EditImages')}
                    </ListItemText>
                </MenuItem>
                <MenuItem onClick={showLibraryDialog}>
                    <ListItemIcon>
                        <Icon name='folder' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ManageLibrary')}
                    </ListItemText>
                </MenuItem>
                <MenuItem onClick={openRenameDialog}>
                    <ListItemIcon>
                        <Icon name='edit' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonRename')}
                    </ListItemText>
                </MenuItem>
                <MenuItem onClick={showRefreshDialog}>
                    <ListItemIcon>
                        <Icon name='refresh' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ScanLibrary')}
                    </ListItemText>
                </MenuItem>
                <MenuItem onClick={showDeleteLibraryDialog}>
                    <ListItemIcon>
                        <Icon name='delete' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonRemove')}
                    </ListItemText>
                </MenuItem>
            </Menu>
        </>
    );
};

export default LibraryCard;
