import React, { FunctionComponent, useCallback, useState } from 'react';
import { type BackupManifestDto } from 'lib/tesserafin-sdk';
import IconButton from '@mui/material/IconButton';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import globalize from 'lib/globalize';
import BackupInfoDialog from './BackupInfoDialog';
import { Icon } from 'ui/components/Icon/Icon';

type BackupProps = {
    backup: BackupManifestDto;
    onRestore: (backup: BackupManifestDto) => void;
};

const Backup: FunctionComponent<BackupProps> = ({ backup, onRestore }) => {
    const [isInfoDialogOpen, setIsInfoDialogOpen] = useState(false);

    const onDialogClose = useCallback(() => {
        setIsInfoDialogOpen(false);
    }, []);

    const openDialog = useCallback(() => {
        setIsInfoDialogOpen(true);
    }, []);

    const restore = useCallback(() => {
        onRestore(backup);
    }, [backup, onRestore]);

    return (
        <>
            <BackupInfoDialog
                backup={backup}
                onClose={onDialogClose}
                open={isInfoDialogOpen}
            />
            <ListItem
                disablePadding
                secondaryAction={
                    <Tooltip
                        disableInteractive
                        title={globalize.translate('LabelRestore')}
                    >
                        <IconButton onClick={restore}>
                            <Icon name='restore' />
                        </IconButton>
                    </Tooltip>
                }
            >
                <ListItemButton onClick={openDialog}>
                    <ListItemText
                        primary={backup.DateCreated}
                        secondary={backup.Path}
                        slotProps={{
                            primary: {
                                variant: 'h3'
                            },
                            secondary: {
                                variant: 'body1'
                            }
                        }}
                    />
                </ListItemButton>
            </ListItem>
        </>
    );
};

export default Backup;
