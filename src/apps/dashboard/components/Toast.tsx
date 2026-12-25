import React, { useCallback } from 'react';
import Snackbar, { SnackbarProps } from '@mui/material/Snackbar';
import IconButton from '@mui/material/IconButton';
import { Icon } from 'ui/components/Icon/Icon';

const Toast = (props: SnackbarProps) => {
    const onCloseClick = useCallback(
        (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
            props.onClose?.(e, 'clickaway');
        },
        [props]
    );

    const action = (
        <IconButton size='small' color='inherit' onClick={onCloseClick}>
            <Icon name='close' size='small' />
        </IconButton>
    );

    return <Snackbar autoHideDuration={3300} action={action} {...props} />;
};

export default Toast;
