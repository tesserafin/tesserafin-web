import Alert from '@mui/material/Alert';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import React, { type FC, useState } from 'react';

import globalize from 'lib/globalize';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';
import { Loading } from 'ui/components/Loading/Loading';

import { getEnvironmentApi, useAnswer, wizardApi } from '../api';

interface FolderPickerProps {
    onPick: (path: string) => void;
    onCancel: () => void;
}

/** The content of a dialog that finds a folder on the server: one walks to it, or types its path. */
export const FolderPicker: FC<FolderPickerProps> = ({ onPick, onCancel }) => {
    /** Empty at the top, where the disks are. */
    const [path, setPath] = useState('');
    const [typed, setTyped] = useState('');
    const {
        data: folders,
        isError,
        isPending,
        isSuccess
    } = useAnswer(['Folders', path], async (api) => {
        const environment = getEnvironmentApi(api);
        const { data } = path
            ? await environment.getDirectoryContents({
                  path,
                  includeDirectories: true
              })
            : await environment.getDrives();
        return data;
    });

    const open = (folder: string) => {
        setPath(folder);
        setTyped(folder);
    };

    const openParent = async () => {
        const { data } = await getEnvironmentApi(wizardApi())
            .getParentPath({ path })
            .catch(() => ({ data: '' }));
        open(data || '');
    };

    return (
        <form
            onSubmit={(event) => {
                // The form of the step is around this one in React, not in the page.
                event.preventDefault();
                event.stopPropagation();
                if (typed.trim() !== path) open(typed.trim());
                else if (path && isSuccess) onPick(path);
            }}
        >
            <DialogTitle>{globalize.translate('HeaderSelectPath')}</DialogTitle>
            <DialogContent className='wizardDialog'>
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
                <ul className='wizardFolders'>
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
                        !typed.trim() || (typed.trim() === path && !isSuccess)
                    }
                >
                    {globalize.translate(
                        typed.trim() === path
                            ? 'WizardFolderChoose'
                            : 'WizardFolderOpen'
                    )}
                </Button>
            </DialogActions>
        </form>
    );
};
