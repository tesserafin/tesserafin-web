import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, useState } from 'react';

import globalize from 'lib/globalize';
import {
    getLibraryStructureApi,
    type LibraryOptions,
    type TesserafinApi,
    type VirtualFolderInfo
} from 'lib/tesserafin-sdk';
import type { CollectionTypeOptions } from 'lib/tesserafin-sdk/generated/models/collection-type-options';
import Button from 'ui/components/Button/Button';
import { SelectField } from 'ui/components/Field/SelectField';
import { Icon } from 'ui/components/Icon/Icon';

import getCollectionTypeOptions from '../utils/collectionTypeOptions';
import { FolderPicker } from './FolderPicker';
import { LibraryOptionFields } from './LibraryOptionFields';

import './libraryDialog.scss';

interface LibraryDialogProps {
    api: TesserafinApi;
    /** The library to change. Without one, the dialog adds a library. */
    library?: VirtualFolderInfo;
    /** The first run asks for the type, the name and the folders only, and scans when it is over. */
    firstRun?: boolean;
    onClose: () => void;
    onSaved: () => void;
}

/** What a library holds, its folders, and the few choices that belong to it. */
export const LibraryDialog: FC<LibraryDialogProps> = ({
    api,
    library,
    firstRun = false,
    onClose,
    onSaved
}) => {
    const types = getCollectionTypeOptions().filter(({ value }) => value);
    const [type, setType] = useState<string>(
        library ? (library.CollectionType ?? 'mixed') : types[0].value
    );
    const [typed, setTyped] = useState<string>();
    const [paths, setPaths] = useState(library?.Locations ?? []);
    const [options, setOptions] = useState<LibraryOptions>({
        CreatePreviews: true,
        UseOnlineSources: true,
        ...library?.LibraryOptions
    });
    const [picking, setPicking] = useState(false);
    const name = typed ?? types.find(({ value }) => value === type)?.name ?? '';
    // The server keeps the folder of the collections by itself.
    const hasFolders = type !== 'boxsets';

    const { mutate, isPending, isError } = useMutation({
        mutationFn: async () => {
            const structure = getLibraryStructureApi(api);
            const LibraryOptions = {
                ...options,
                PathInfos: paths.map((Path) => ({ Path }))
            };
            if (library) {
                await structure.updateLibraryOptions({
                    updateLibraryOptionsDto: {
                        Id: library.ItemId ?? undefined,
                        LibraryOptions
                    }
                });
            } else {
                await structure.addVirtualFolder({
                    name: name.trim(),
                    collectionType:
                        type === 'mixed'
                            ? undefined
                            : (type as CollectionTypeOptions),
                    refreshLibrary: !firstRun,
                    addVirtualFolderDto: { LibraryOptions }
                });
            }
        },
        onSuccess: onSaved
    });

    return (
        <Dialog open fullWidth maxWidth='sm' onClose={onClose}>
            {picking ? (
                <FolderPicker
                    api={api}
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
                        mutate();
                    }}
                >
                    <DialogTitle>
                        {library?.Name ??
                            globalize.translate('ButtonAddMediaLibrary')}
                    </DialogTitle>
                    <DialogContent className='libraryDialog'>
                        {!library && (
                            <>
                                <SelectField
                                    id='selectLibraryType'
                                    label={globalize.translate(
                                        'LabelContentType'
                                    )}
                                    options={types.map(
                                        ({ value, name: label }) => ({
                                            value,
                                            label
                                        })
                                    )}
                                    value={type}
                                    onChange={setType}
                                />
                                <TextField
                                    id='txtLibraryName'
                                    label={globalize.translate('LabelName')}
                                    value={name}
                                    onChange={(event) =>
                                        setTyped(event.target.value)
                                    }
                                    required
                                    fullWidth
                                    slotProps={{
                                        htmlInput: { autoComplete: 'off' }
                                    }}
                                />
                            </>
                        )}
                        {hasFolders && (
                            <>
                                <ul className='libraryFolders'>
                                    {paths.map((path) => (
                                        <li key={path}>
                                            <span dir='ltr'>{path}</span>
                                            <Button
                                                variant='text'
                                                aria-label={`${globalize.translate('ButtonRemove')} — ${path}`}
                                                onClick={() =>
                                                    setPaths((all) =>
                                                        all.filter(
                                                            (other) =>
                                                                other !== path
                                                        )
                                                    )
                                                }
                                            >
                                                {globalize.translate(
                                                    'ButtonRemove'
                                                )}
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
                            </>
                        )}
                        {!firstRun && (
                            <LibraryOptionFields
                                type={type}
                                options={options}
                                onChange={(changed) =>
                                    setOptions((all) => ({
                                        ...all,
                                        ...changed
                                    }))
                                }
                            />
                        )}
                        {isError && (
                            <Alert severity='error'>
                                {globalize.translate('LibrarySaveError')}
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
                                isPending ||
                                (hasFolders && !paths.length) ||
                                (!library && !name.trim())
                            }
                        >
                            {globalize.translate(library ? 'Save' : 'Add')}
                        </Button>
                    </DialogActions>
                </form>
            )}
        </Dialog>
    );
};
