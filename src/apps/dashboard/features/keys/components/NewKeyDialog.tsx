import TextField from '@mui/material/TextField';
import React from 'react';

import { ShownOnceDialog } from 'apps/dashboard/components/ShownOnceDialog';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { AuthenticationInfo } from 'lib/tesserafin-sdk';
import { ApiKeyAccess } from 'lib/tesserafin-sdk/generated/models';

interface NewKeyDialogProps {
    /** The key that was just made, or nothing. */
    newKey?: AuthenticationInfo;
    onClose: () => void;
}

/** Shows a new API key, once: the server keeps only its hash. */
export const NewKeyDialog = ({ newKey, onClose }: NewKeyDialogProps) => {
    const { api } = useApi();

    return (
        <ShownOnceDialog
            title={globalize.translate('HeaderNewApiKey')}
            text={globalize.translate('MessageNewApiKey')}
            label={globalize.translate('HeaderApiKey')}
            value={newKey?.AccessToken}
            onClose={onClose}
        >
            {newKey?.Access === ApiKeyAccess.LibraryChanges && (
                <TextField
                    fullWidth
                    label={globalize.translate('LabelWebhookAddress')}
                    helperText={globalize.translate('WebhookAddressHelp')}
                    value={`${api?.basePath}/Library/Media/Webhook`}
                    slotProps={{ htmlInput: { readOnly: true } }}
                />
            )}
        </ShownOnceDialog>
    );
};
