import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, type FormEvent, useId, useState } from 'react';

import globalize from 'lib/globalize';
import { ApiKeyAccess } from 'lib/tesserafin-sdk/generated/models';
import Button from 'ui/components/Button/Button';
import { SelectField } from 'ui/components/Field/SelectField';

import { ACCESS_NAMES } from '../constants/accessNames';

interface CreateKeyDialogProps {
    onClose: () => void;
    onCreate: (app: string, access: ApiKeyAccess) => void;
}

/** Asks which application a key is for, and what it opens. The key that opens least is offered first. */
export const CreateKeyDialog: FC<CreateKeyDialogProps> = ({
    onClose,
    onCreate
}) => {
    const titleId = useId();
    const [app, setApp] = useState('');
    const [access, setAccess] = useState<ApiKeyAccess>(
        ApiKeyAccess.LibraryChanges
    );
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        onCreate(app.trim(), access);
    };

    return (
        <Dialog
            open
            onClose={onClose}
            maxWidth='xs'
            fullWidth
            slotProps={{ paper: { 'aria-labelledby': titleId } }}
        >
            <form onSubmit={onSubmit}>
                <DialogTitle id={titleId}>
                    {globalize.translate('HeaderNewApiKey')}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        <TextField
                            autoFocus
                            required
                            label={globalize.translate('LabelAppName')}
                            value={app}
                            onChange={(event) => setApp(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 64 } }}
                        />
                        <SelectField
                            label={globalize.translate('ApiKeyOpens')}
                            options={Object.values(ApiKeyAccess)
                                .reverse()
                                .map((value) => ({
                                    value,
                                    label: globalize.translate(
                                        ACCESS_NAMES[value]
                                    )
                                }))}
                            value={access}
                            onChange={(value) =>
                                setAccess(value as ApiKeyAccess)
                            }
                        />
                        <Typography color='text.secondary' variant='body2'>
                            {globalize.translate(
                                access === ApiKeyAccess.LibraryChanges
                                    ? 'ApiKeyLibraryChangesHelp'
                                    : 'ApiKeyEverythingHelp'
                            )}
                        </Typography>
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>
                        {globalize.translate('ButtonCancel')}
                    </Button>
                    <Button type='submit' disabled={!app.trim()}>
                        {globalize.translate('Create')}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};
