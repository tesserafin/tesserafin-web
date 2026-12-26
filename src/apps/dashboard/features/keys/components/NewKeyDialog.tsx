import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import React, { useCallback } from 'react';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { copy } from 'scripts/clipboard';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

interface NewKeyDialogProps {
    /** The key that was just made, or nothing. */
    accessToken?: string;
    onClose: () => void;
}

/** Shows a new API key, once: the server keeps only its hash. */
export const NewKeyDialog = ({ accessToken, onClose }: NewKeyDialogProps) => {
    const onCopy = useCallback(async () => {
        await copy(accessToken ?? '');
        toast(globalize.translate('Copied'));
    }, [accessToken]);

    return (
        <Dialog open={!!accessToken} maxWidth='sm' fullWidth>
            <DialogTitle>{globalize.translate('HeaderNewApiKey')}</DialogTitle>
            <DialogContent>
                <DialogContentText sx={{ marginBottom: 2 }}>
                    {globalize.translate('MessageNewApiKey')}
                </DialogContentText>
                <TextField
                    fullWidth
                    label={globalize.translate('HeaderApiKey')}
                    value={accessToken ?? ''}
                    slotProps={{ htmlInput: { readOnly: true } }}
                />
            </DialogContent>
            <DialogActions>
                <Button
                    startIcon={<Icon name='content_copy' />}
                    onClick={onCopy}
                >
                    {globalize.translate('Copy')}
                </Button>
                <Button onClick={onClose}>
                    {globalize.translate('ButtonOk')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
