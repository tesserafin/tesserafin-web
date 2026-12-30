import Alert from '@mui/material/Alert';
import React, { useState } from 'react';

import { LibraryDialog } from 'apps/dashboard/features/libraries/components/LibraryDialog';
import getCollectionTypeOptions from 'apps/dashboard/features/libraries/utils/collectionTypeOptions';
import ConfirmDialog from 'components/ConfirmDialog';
import globalize from 'lib/globalize';
import { getLibraryStructureApi } from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';

import { useAnswer, wizardApi } from '../api';
import { WizardStep } from '../components/WizardStep';

/** Which folders hold the media. */
const Library = () => {
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<string>();
    const [failed, setFailed] = useState(false);
    const { data: libraries, refetch } = useAnswer(
        ['Libraries'],
        async (api) =>
            (await getLibraryStructureApi(api).getVirtualFolders()).data
    );
    const typeName = (type: string | null = 'mixed') =>
        getCollectionTypeOptions().find(
            ({ value }) => value === (type ?? 'mixed')
        )?.name;

    return (
        <WizardStep
            step='library'
            title={globalize.translate('HeaderSetupLibrary')}
        >
            <p>{globalize.translate('WizardLibraryIntro')}</p>
            <ul className='wizardLibraries'>
                {libraries?.map((library) => (
                    <li key={library.ItemId ?? library.Name}>
                        <div>
                            <strong>{library.Name}</strong>
                            {' — '}
                            {typeName(library.CollectionType)}
                            {library.Locations?.map((path) => (
                                <div key={path} dir='ltr'>
                                    {path}
                                </div>
                            ))}
                        </div>
                        <Button
                            variant='text'
                            aria-label={`${globalize.translate('ButtonRemove')} — ${library.Name}`}
                            onClick={() => setRemoving(library.Name ?? '')}
                        >
                            {globalize.translate('ButtonRemove')}
                        </Button>
                    </li>
                ))}
            </ul>
            {failed && (
                <Alert severity='error'>
                    {globalize.translate('ErrorDefault')}
                </Alert>
            )}
            <Button
                id='addLibrary'
                variant='outlined'
                startIcon={<Icon name='add' />}
                onClick={() => setAdding(true)}
            >
                {globalize.translate('ButtonAddMediaLibrary')}
            </Button>

            {adding && (
                <LibraryDialog
                    api={wizardApi()}
                    firstRun
                    onClose={() => setAdding(false)}
                    onSaved={() => {
                        setAdding(false);
                        void refetch();
                    }}
                />
            )}
            <ConfirmDialog
                open={removing !== undefined}
                title={globalize.translate('HeaderRemoveMediaFolder')}
                text={globalize.translate(
                    'MessageAreYouSureYouWishToRemoveMediaFolder'
                )}
                confirmButtonColor='error'
                confirmButtonText={globalize.translate('ButtonRemove')}
                onCancel={() => setRemoving(undefined)}
                onConfirm={async () => {
                    setRemoving(undefined);
                    setFailed(false);
                    await getLibraryStructureApi(wizardApi())
                        .removeVirtualFolder({
                            name: removing,
                            refreshLibrary: false
                        })
                        .catch(() => setFailed(true));
                    void refetch();
                }}
            />
        </WizardStep>
    );
};

export default Library;
