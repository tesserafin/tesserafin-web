import Alert from '@mui/material/Alert';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useState } from 'react';

import globalize from 'lib/globalize';
import type { TesserafinApi } from 'lib/tesserafin-sdk';
import { EnvironmentApi } from 'lib/tesserafin-sdk/generated/api/environment-api';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';
import { Loading } from 'ui/components/Loading/Loading';

interface FolderPickerProps {
    api: TesserafinApi;
    onPick: (path: string) => void;
    onCancel: () => void;
}

/** The content of a dialog that finds a folder on the server: one walks to it, or types its path. */
export const FolderPicker: FC<FolderPickerProps> = ({
    api,
    onPick,
    onCancel
}) => {
    const environment = new EnvironmentApi(
        api.configuration,
        undefined,
        api.axiosInstance
    );
    /** Empty at the top, where the disks are. */
    const [path, setPath] = useState('');
    const [typed, setTyped] = useState('');
    const {
        data: folders,
        isError,
        isPending,
        refetch
    } = useQuery({
        queryKey: ['Folders', path],
        queryFn: async () => {
            const { data } = path
                ? await environment.getDirectoryContents({
                      path,
                      includeDirectories: true
                  })
                : await environment.getDrives();
            return data;
        },
        gcTime: 0,
        // The dialog says what failed, and its button tries again.
        retry: false
    });

    const open = (folder: string) => {
        setPath(folder);
        setTyped(folder);
    };

    const openParent = async () => {
        const { data } = await environment
            .getParentPath({ path })
            .catch(() => ({ data: '' }));
        open(data || '');
    };

    return (
        <form
            onSubmit={(event) => {
                // Another form may be around this one in React, not in the page.
                event.preventDefault();
                event.stopPropagation();
                if (typed.trim() !== path) open(typed.trim());
                else if (isError) void refetch();
                else onPick(path);
            }}
        >
            <DialogTitle>{globalize.translate('HeaderSelectPath')}</DialogTitle>
            <DialogContent className='libraryDialog'>
                <TextField
                    id='txtFolderPath'
                    label={globalize.translate('LabelPath')}
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    fullWidth
                    slotProps={{
                        htmlInput: {
                            autoComplete: 'off',
                            autoCapitalize: 'off',
                            spellCheck: false
                        }
                    }}
                />
                {isError && (
                    <Alert severity='error'>
                        {globalize.translate('WizardFolderUnreadable')}
                    </Alert>
                )}
                {isPending && <Loading />}
                <ul className='libraryFolders'>
                    {path && (
                        <li>
                            <Button
                                variant='text'
                                startIcon={<Icon name='arrow_upward' />}
                                onClick={openParent}
                            >
                                {globalize.translate('WizardFolderParent')}
                            </Button>
                        </li>
                    )}
                    {folders?.map((folder) => (
                        <li key={folder.Path}>
                            <Button
                                variant='text'
                                startIcon={<Icon name='folder' />}
                                onClick={() => open(folder.Path ?? '')}
                            >
                                {folder.Name}
                            </Button>
                        </li>
                    ))}
                </ul>
            </DialogContent>
            <DialogActions>
                <Button variant='text' onClick={onCancel}>
                    {globalize.translate('ButtonCancel')}
                </Button>
                <Button
                    type='submit'
                    disabled={
                        typed.trim() === path &&
                        !isError &&
                        (!path || isPending)
                    }
                >
                    {globalize.translate(
                        typed.trim() === path && !isError
                            ? 'WizardFolderChoose'
                            : 'WizardFolderOpen'
                    )}
                </Button>
            </DialogActions>
        </form>
    );
};
