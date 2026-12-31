import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, { type FormEvent, useId, useState } from 'react';

import globalize from 'lib/globalize';
import type { CreateWebhookDto } from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';

interface CreateWebhookDialogProps {
    /** The server has not answered yet. */
    isPending: boolean;
    /** The address that the server refused. */
    refusedUrl?: string;
    onClose: () => void;
    onCreate: (webhook: CreateWebhookDto) => void;
}

/** Asks for the name and the address of an application. */
export const CreateWebhookDialog = ({
    isPending,
    refusedUrl,
    onClose,
    onCreate
}: CreateWebhookDialogProps) => {
    const titleId = useId();
    const [name, setName] = useState('');
    const [url, setUrl] = useState('');
    const isRefused = !!refusedUrl && url.trim() === refusedUrl;
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        onCreate({ Name: name.trim(), Url: url.trim() });
    };

    return (
        <Dialog
            open
            onClose={onClose}
            maxWidth='sm'
            fullWidth
            slotProps={{ paper: { 'aria-labelledby': titleId } }}
        >
            <form onSubmit={onSubmit}>
                <DialogTitle id={titleId}>
                    {globalize.translate('HeaderNewWebhook')}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        <TextField
                            autoFocus
                            required
                            label={globalize.translate('LabelAppName')}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 64 } }}
                        />
                        <TextField
                            required
                            type='url'
                            label={globalize.translate('LabelWebhookAddress')}
                            placeholder='http://192.168.1.20:8123/api/webhook/…'
                            helperText={globalize.translate(
                                isRefused
                                    ? 'WebhookAddressRefused'
                                    : 'NewWebhookAddressHelp'
                            )}
                            error={isRefused}
                            value={url}
                            onChange={(event) => setUrl(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 2048 } }}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>
                        {globalize.translate('ButtonCancel')}
                    </Button>
                    <Button
                        type='submit'
                        disabled={isPending || !name.trim() || !url.trim()}
                    >
                        {globalize.translate('Create')}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};
