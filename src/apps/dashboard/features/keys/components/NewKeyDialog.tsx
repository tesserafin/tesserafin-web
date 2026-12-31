import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, { useCallback } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { AuthenticationInfo } from 'lib/tesserafin-sdk';
import { ApiKeyAccess } from 'lib/tesserafin-sdk/generated/models';
import { copy } from 'scripts/clipboard';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

interface NewKeyDialogProps {
    /** The key that was just made, or nothing. */
    newKey?: AuthenticationInfo;
    onClose: () => void;
}

/** Shows a new API key, once: the server keeps only its hash. */
export const NewKeyDialog = ({ newKey, onClose }: NewKeyDialogProps) => {
    const { api } = useApi();
    const onCopy = useCallback(async () => {
        await copy(newKey?.AccessToken ?? '');
        toast(globalize.translate('Copied'));
    }, [newKey]);

    return (
        <Dialog open={!!newKey} maxWidth='sm' fullWidth>
            <DialogTitle>{globalize.translate('HeaderNewApiKey')}</DialogTitle>
            <DialogContent>
                <DialogContentText sx={{ marginBottom: 2 }}>
                    {globalize.translate('MessageNewApiKey')}
                </DialogContentText>
                <Stack spacing={2}>
                    <TextField
                        fullWidth
                        label={globalize.translate('HeaderApiKey')}
                        value={newKey?.AccessToken ?? ''}
                        slotProps={{ htmlInput: { readOnly: true } }}
                    />
                    {newKey?.Access === ApiKeyAccess.LibraryChanges && (
                        <TextField
                            fullWidth
                            label={globalize.translate('LabelWebhookAddress')}
                            helperText={globalize.translate(
                                'WebhookAddressHelp'
                            )}
                            value={`${api?.basePath}/Library/Media/Webhook`}
                            slotProps={{ htmlInput: { readOnly: true } }}
                        />
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button
                    startIcon={<Icon name='content_copy' />}
                    onClick={onCopy}
                >
                    {globalize.translate('CopyApiKey')}
                </Button>
                <Button onClick={onClose}>
                    {globalize.translate('ButtonOk')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
