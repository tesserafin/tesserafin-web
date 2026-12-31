import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, { type PropsWithChildren, useCallback, useId } from 'react';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { copy } from 'scripts/clipboard';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

interface ShownOnceDialogProps {
    title: string;
    text: string;
    label: string;
    /** The key that was just made, or nothing. */
    value?: string | null;
    onClose: () => void;
}

/** Shows a new key, which the server does not show again. */
export const ShownOnceDialog = ({
    title,
    text,
    label,
    value,
    onClose,
    children
}: PropsWithChildren<ShownOnceDialogProps>) => {
    const titleId = useId();
    const onCopy = useCallback(async () => {
        try {
            await copy(value ?? '');
            toast(globalize.translate('Copied'));
        } catch {
            toast(globalize.translate('CopyFailed'));
        }
    }, [value]);

    return (
        <Dialog
            open={!!value}
            maxWidth='sm'
            fullWidth
            slotProps={{ paper: { 'aria-labelledby': titleId } }}
        >
            <DialogTitle id={titleId}>{title}</DialogTitle>
            <DialogContent>
                <DialogContentText sx={{ marginBottom: 2 }}>
                    {text}
                </DialogContentText>
                <Stack spacing={2}>
                    <TextField
                        fullWidth
                        label={label}
                        value={value ?? ''}
                        slotProps={{ htmlInput: { readOnly: true } }}
                    />
                    {children}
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
