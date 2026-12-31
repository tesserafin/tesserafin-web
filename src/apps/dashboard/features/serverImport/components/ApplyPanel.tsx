import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
    type AdoptionPlanAccountDto,
    type AdoptionPlanDto,
    type AdoptionSource,
    AdoptionUserAction
} from 'lib/tesserafin-sdk';
import React, { type FC, useMemo, useState } from 'react';

import { useVirtualFolders } from 'apps/dashboard/features/libraries/api/useVirtualFolders';
import ConfirmDialog from 'components/ConfirmDialog';
import globalize from 'lib/globalize';

import { useApplyImport } from '../api/useApplyImport';
import RefusalAlert from './RefusalAlert';

interface NewAccountInput {
    password: string;
    confirm: string;
    libraryIds: string[];
}

interface ApplyPanelProps {
    sessionId: string;
    source: AdoptionSource | undefined;
    plan: AdoptionPlanDto;
    /** The accounts of the other server whose Tesserafin account an interrupted apply already created. */
    alreadyCreated: ReadonlySet<string>;
    onStarted: () => void;
}

/**
 * Collects what only the administrator can give: a password and the libraries of each account the
 * plan creates. The server checks both; the page only makes sure each password was typed twice.
 */
const ApplyPanel: FC<ApplyPanelProps> = ({
    sessionId,
    source,
    plan,
    alreadyCreated,
    onStarted
}) => {
    const apply = useApplyImport(sessionId);
    const { data: libraries } = useVirtualFolders();
    const [confirming, setConfirming] = useState(false);
    const toCreate = useMemo<AdoptionPlanAccountDto[]>(
        () =>
            (plan.Accounts ?? []).filter(
                (a) =>
                    a.Action === AdoptionUserAction.Create &&
                    !alreadyCreated.has(a.SourceUserId)
            ),
        [alreadyCreated, plan.Accounts]
    );
    const [inputs, setInputs] = useState<Record<string, NewAccountInput>>({});
    const input = (id: string): NewAccountInput =>
        inputs[id] ?? { password: '', confirm: '', libraryIds: [] };
    const update = (id: string, change: Partial<NewAccountInput>) =>
        setInputs((all) => ({ ...all, [id]: { ...input(id), ...change } }));

    const mismatch = toCreate.some(
        (a) => input(a.SourceUserId).password !== input(a.SourceUserId).confirm
    );
    const missing = toCreate.some((a) => !input(a.SourceUserId).password);

    const onConfirm = () => {
        setConfirming(false);
        apply.mutate(
            {
                PlanSha256: plan.Sha256,
                NewAccounts: toCreate.map((a) => ({
                    SourceUserId: a.SourceUserId,
                    Password: input(a.SourceUserId).password,
                    LibraryIds: input(a.SourceUserId).libraryIds
                }))
            },
            {
                onSuccess: () => {
                    // The passwords are not kept in the page once the server has them.
                    setInputs({});
                    onStarted();
                }
            }
        );
    };

    return (
        <Box data-apply-panel>
            <Typography variant='h2'>
                {globalize.translate('HeaderServerImportApply')}
            </Typography>
            <Typography color='text.secondary' sx={{ mb: 2 }}>
                {globalize.translate('ServerImportApplyHelp')}
            </Typography>
            <Stack spacing={3}>
                {toCreate.map((account) => {
                    const value = input(account.SourceUserId);
                    return (
                        <Box
                            key={account.SourceUserId}
                            data-new-account={account.NewAccountName}
                        >
                            <Typography variant='h3'>
                                {globalize.translate(
                                    'ServerImportNewAccount',
                                    account.NewAccountName ?? ''
                                )}
                            </Typography>
                            <Stack direction='row' spacing={2} sx={{ my: 1 }}>
                                <TextField
                                    type='password'
                                    autoComplete='new-password'
                                    label={globalize.translate(
                                        'LabelServerImportPassword'
                                    )}
                                    helperText={globalize.translate(
                                        'ServerImportPasswordHelp'
                                    )}
                                    value={value.password}
                                    onChange={(e) =>
                                        update(account.SourceUserId, {
                                            password: e.target.value
                                        })
                                    }
                                />
                                <TextField
                                    type='password'
                                    autoComplete='new-password'
                                    label={globalize.translate(
                                        'LabelServerImportPasswordConfirm'
                                    )}
                                    value={value.confirm}
                                    error={
                                        value.confirm !== '' &&
                                        value.confirm !== value.password
                                    }
                                    onChange={(e) =>
                                        update(account.SourceUserId, {
                                            confirm: e.target.value
                                        })
                                    }
                                />
                            </Stack>
                            <Typography variant='body2' color='text.secondary'>
                                {globalize.translate(
                                    'ServerImportLibrariesHelp'
                                )}
                            </Typography>
                            <FormGroup row>
                                {(libraries ?? []).map(
                                    (library) =>
                                        library.ItemId && (
                                            <FormControlLabel
                                                key={library.ItemId}
                                                label={library.Name}
                                                control={
                                                    <Checkbox
                                                        checked={value.libraryIds.includes(
                                                            library.ItemId
                                                        )}
                                                        onChange={(e) =>
                                                            update(
                                                                account.SourceUserId,
                                                                {
                                                                    libraryIds:
                                                                        e.target
                                                                            .checked
                                                                            ? [
                                                                                  ...value.libraryIds,
                                                                                  library.ItemId!
                                                                              ]
                                                                            : value.libraryIds.filter(
                                                                                  (
                                                                                      id
                                                                                  ) =>
                                                                                      id !==
                                                                                      library.ItemId
                                                                              )
                                                                }
                                                            )
                                                        }
                                                    />
                                                }
                                            />
                                        )
                                )}
                            </FormGroup>
                        </Box>
                    );
                })}
                {mismatch && (
                    <Alert severity='warning'>
                        {globalize.translate('ServerImportPasswordMismatch')}
                    </Alert>
                )}
                <RefusalAlert error={apply.error} source={source} />
                <Box>
                    <Button
                        color='warning'
                        disabled={apply.isPending || mismatch || missing}
                        onClick={() => setConfirming(true)}
                    >
                        {globalize.translate('ButtonServerImportApply')}
                    </Button>
                </Box>
            </Stack>
            <ConfirmDialog
                open={confirming}
                title={globalize.translate('HeaderServerImportApply')}
                text={globalize.translate('ServerImportApplyConfirm')}
                confirmButtonText={globalize.translate(
                    'ButtonServerImportApply'
                )}
                confirmButtonColor='warning'
                onConfirm={onConfirm}
                onCancel={() => setConfirming(false)}
            />
        </Box>
    );
};

export default ApplyPanel;
