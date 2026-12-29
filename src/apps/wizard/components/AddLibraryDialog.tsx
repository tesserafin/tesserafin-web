import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, useState } from 'react';

import getCollectionTypeOptions from 'apps/dashboard/features/libraries/utils/collectionTypeOptions';
import globalize from 'lib/globalize';
import Button from 'ui/components/Button/Button';
import { SelectField } from 'ui/components/Field/SelectField';
import { Icon } from 'ui/components/Icon/Icon';

import { wizardApi } from '../api';
import { createLibrary, type NewLibrary } from '../createLibrary';
import { FolderPicker } from './FolderPicker';

interface AddLibraryDialogProps {
    onClose: () => void;
    onAdded: () => void;
}

/** What a library holds, its name and its folders. The dashboard has the rest of its options. */
export const AddLibraryDialog: FC<AddLibraryDialogProps> = ({
    onClose,
    onAdded
}) => {
    const types = getCollectionTypeOptions().filter(({ value }) => value);
    const [type, setType] = useState(types[0].value);
    const [typed, setTyped] = useState<string>();
    const [paths, setPaths] = useState<string[]>([]);
    const [picking, setPicking] = useState(false);
    const name = typed ?? types.find(({ value }) => value === type)?.name ?? '';

    const { mutate, isPending, isError } = useMutation({
        mutationFn: (library: NewLibrary) =>
            createLibrary(wizardApi(), library),
        onSuccess: onAdded
    });

    return (
        <Dialog open fullWidth maxWidth='sm' onClose={onClose}>
            {picking ? (
                <FolderPicker
                    onCancel={() => setPicking(false)}
                    onPick={(path) => {
                        setPaths((all) => [...new Set([...all, path])]);
                        setPicking(false);
                    }}
                />
            ) : (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        mutate({ name: name.trim(), type, paths });
                    }}
                >
                    <DialogTitle>
                        {globalize.translate('ButtonAddMediaLibrary')}
                    </DialogTitle>
                    <DialogContent className='wizardDialog'>
                        <SelectField
                            id='selectLibraryType'
                            label={globalize.translate('LabelContentType')}
                            options={types.map(({ value, name: label }) => ({
                                value,
                                label
                            }))}
                            value={type}
                            onChange={setType}
                        />
                        <TextField
                            id='txtLibraryName'
                            label={globalize.translate('LabelName')}
                            value={name}
                            onChange={(event) => setTyped(event.target.value)}
                            required
                            fullWidth
                            slotProps={{ htmlInput: { autoComplete: 'off' } }}
                        />
                        <ul className='wizardFolders'>
                            {paths.map((path) => (
                                <li key={path}>
                                    <span dir='ltr'>{path}</span>
                                    <Button
                                        variant='text'
                                        aria-label={`${globalize.translate('ButtonRemove')} — ${path}`}
                                        onClick={() =>
                                            setPaths((all) =>
                                                all.filter(
                                                    (other) => other !== path
                                                )
                                            )
                                        }
                                    >
                                        {globalize.translate('ButtonRemove')}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                        <Button
                            variant='outlined'
                            className='btnAddFolder'
                            startIcon={<Icon name='add' />}
                            onClick={() => setPicking(true)}
                        >
                            {globalize.translate('WizardFolderAdd')}
                        </Button>
                        {isError && (
                            <Alert severity='error'>
                                {globalize.translate(
                                    'ErrorAddingMediaPathToVirtualFolder'
                                )}
                            </Alert>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button variant='text' onClick={onClose}>
                            {globalize.translate('ButtonCancel')}
                        </Button>
                        <Button
                            type='submit'
                            disabled={
                                isPending || !paths.length || !name.trim()
                            }
                        >
                            {globalize.translate('Add')}
                        </Button>
                    </DialogActions>
                </form>
            )}
        </Dialog>
    );
};
