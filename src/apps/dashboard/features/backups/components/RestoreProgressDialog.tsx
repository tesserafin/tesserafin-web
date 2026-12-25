import React, { FunctionComponent } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { Progress } from 'ui/components/Progress/Progress';
import DialogContentText from '@mui/material/DialogContentText';
import Stack from '@mui/material/Stack';
import globalize from 'lib/globalize';

type IProps = {
    open: boolean;
};

const RestoreProgressDialog: FunctionComponent<IProps> = ({ open }) => {
    return (
        <Dialog open={open} maxWidth={'xs'} fullWidth>
            <DialogTitle>
                {globalize.translate('MessageRestoreInProgress')}
            </DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <DialogContentText>
                        {globalize.translate('MessageWaitingForServer')}
                    </DialogContentText>
                    <Progress
                        label={globalize.translate('MessageRestoreInProgress')}
                    />
                </Stack>
            </DialogContent>
        </Dialog>
    );
};

export default RestoreProgressDialog;
