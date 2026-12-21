import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FormEvent, useCallback, useState } from 'react';

import globalize from 'lib/globalize';
import {
    createPasskey,
    isPasskeyCancel,
    type PasskeySupport
} from 'lib/passkeys/webauthn';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import type { PasskeyDto } from 'lib/tesserafin-sdk/generated/models/passkey-dto';
import { loadPasskeysApi } from 'lib/tesserafin-sdk/httpApis';

import './PasskeysSettings.scss';

const MY_PASSKEYS_KEY = ['Passkeys', 'Me'] as const;

function formatDate(value: string | null | undefined) {
    return value
        ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' })
        : '';
}

function lastUse(passkey: PasskeyDto) {
    if (!passkey.LastUsedAt) return globalize.translate('PasskeyNeverUsed');
    return passkey.LastUsedDeviceName
        ? globalize.translate(
              'PasskeyLastUsed',
              formatDate(passkey.LastUsedAt),
              passkey.LastUsedDeviceName
          )
        : globalize.translate(
              'PasskeyLastUsedDate',
              formatDate(passkey.LastUsedAt)
          );
}

function SupportNotice({ support }: { support: PasskeySupport }) {
    switch (support.kind) {
        case 'off':
            return (
                <Alert severity='info'>
                    {globalize.translate('PasskeysOff')}
                </Alert>
            );
        case 'unsupported':
            return (
                <Alert severity='info'>
                    {globalize.translate(
                        'PasskeysUnsupported',
                        support.expectedOrigin
                    )}
                </Alert>
            );
        case 'wrong-host':
            return (
                <Alert severity='info'>
                    {globalize.translate(
                        'PasskeysWrongHost',
                        support.expectedOrigin,
                        support.currentOrigin
                    )}
                </Alert>
            );
        default:
            return null;
    }
}

export interface PasskeysSettingsProps {
    api: TesserafinApi;
    support: PasskeySupport;
}

/** Settings → Passkeys (RFC-0012 §5.2): list, add, rename and delete the signed-in person's passkeys. */
export function PasskeysSettings({
    api,
    support
}: Readonly<PasskeysSettingsProps>) {
    const queryClient = useQueryClient();
    const [status, setStatus] = useState<{
        severity: 'success' | 'error';
        text: string;
    }>();
    const [renaming, setRenaming] = useState<PasskeyDto>();
    const [newName, setNewName] = useState('');
    const [deleting, setDeleting] = useState<PasskeyDto>();

    const { data: passkeys, isPending } = useQuery({
        queryKey: [...MY_PASSKEYS_KEY, api.basePath],
        queryFn: async ({ signal }) =>
            (await (await loadPasskeysApi(api)).getMyPasskeys({ signal })).data
    });
    const refresh = useCallback(
        () => queryClient.invalidateQueries({ queryKey: MY_PASSKEYS_KEY }),
        [queryClient]
    );

    const add = useMutation({
        mutationFn: async () => {
            const passkeysApi = await loadPasskeysApi(api);
            const { data: ceremony } =
                await passkeysApi.getPasskeyRegistrationOptions();
            if (!ceremony.CeremonyId || !ceremony.Options) {
                throw new Error('The server sent no passkey ceremony');
            }
            const credential = await createPasskey(
                ceremony.Options as Record<string, unknown>
            );
            await passkeysApi.registerPasskey({
                registerPasskeyRequest: {
                    CeremonyId: ceremony.CeremonyId,
                    Credential: credential
                }
            });
        },
        onMutate: () => setStatus(undefined),
        onSuccess: () => {
            setStatus({
                severity: 'success',
                text: globalize.translate('PasskeyAdded')
            });
            void refresh();
        },
        onError: (error) => {
            if (!isPasskeyCancel(error)) {
                setStatus({
                    severity: 'error',
                    text: globalize.translate('PasskeyAddFailed')
                });
            }
        }
    });

    const rename = useMutation({
        mutationFn: async ({ id, name }: { id: string; name: string }) => {
            await (await loadPasskeysApi(api)).renameMyPasskey({
                passkeyId: id,
                renamePasskeyRequest: { Name: name }
            });
        },
        onSuccess: () => {
            setRenaming(undefined);
            void refresh();
        },
        onError: () =>
            setStatus({
                severity: 'error',
                text: globalize.translate('PasskeyActionFailed')
            })
    });

    const remove = useMutation({
        mutationFn: async (id: string) => {
            await (await loadPasskeysApi(api)).deleteMyPasskey({
                passkeyId: id
            });
        },
        onSuccess: () => {
            setDeleting(undefined);
            void refresh();
        },
        onError: () =>
            setStatus({
                severity: 'error',
                text: globalize.translate('PasskeyActionFailed')
            })
    });

    const onAdd = useCallback(() => add.mutate(), [add]);
    const onRenameSubmit = useCallback(
        (e: FormEvent) => {
            e.preventDefault();
            const name = newName.trim();
            if (renaming?.Id && name) rename.mutate({ id: renaming.Id, name });
        },
        [newName, rename, renaming]
    );

    return (
        <section className='rf-passkeys' aria-labelledby='rf-passkeys-title'>
            <h2 id='rf-passkeys-title' className='rf-passkeys__title'>
                {globalize.translate('Passkeys')}
            </h2>
            <p className='rf-passkeys__help'>
                {globalize.translate('PasskeysHelp')}
            </p>
            <SupportNotice support={support} />
            {status && (
                <Alert
                    severity={status.severity}
                    role={status.severity === 'error' ? 'alert' : 'status'}
                >
                    {status.text}
                </Alert>
            )}

            {!isPending && passkeys?.length === 0 && (
                <p className='rf-passkeys__empty'>
                    {globalize.translate('PasskeyNone')}
                </p>
            )}
            {!!passkeys?.length && (
                <ul className='rf-passkeys__list'>
                    {passkeys.map((p) => (
                        <li
                            key={p.Id ?? p.Name}
                            className='rf-passkeys__item'
                            data-rf-passkey={p.Id ?? p.Name}
                        >
                            <div className='rf-passkeys__name'>
                                <span>{p.Name}</span>
                                {p.IsSynced && (
                                    <Chip
                                        size='small'
                                        label={globalize.translate(
                                            'PasskeySynced'
                                        )}
                                    />
                                )}
                            </div>
                            <div className='rf-passkeys__meta'>
                                {[
                                    p.Model,
                                    globalize.translate(
                                        'PasskeyCreatedOn',
                                        formatDate(p.CreatedAt)
                                    ),
                                    lastUse(p)
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </div>
                            <div className='rf-passkeys__actions'>
                                <Button
                                    variant='text'
                                    aria-label={`${globalize.translate('PasskeyRename')}: ${p.Name}`}
                                    onClick={() => {
                                        setNewName(p.Name ?? '');
                                        setRenaming(p);
                                    }}
                                >
                                    {globalize.translate('ButtonRename')}
                                </Button>
                                <Button
                                    variant='text'
                                    color='error'
                                    aria-label={`${globalize.translate('PasskeyDelete')}: ${p.Name}`}
                                    onClick={() => setDeleting(p)}
                                >
                                    {globalize.translate('Delete')}
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {support.kind === 'ready' && (
                <Button onClick={onAdd} disabled={add.isPending}>
                    {globalize.translate('PasskeyAdd')}
                </Button>
            )}

            <Dialog open={!!renaming} onClose={() => setRenaming(undefined)}>
                <form onSubmit={onRenameSubmit}>
                    <DialogTitle>
                        {globalize.translate('PasskeyRename')}
                    </DialogTitle>
                    <DialogContent>
                        <TextField
                            autoFocus
                            fullWidth
                            margin='dense'
                            label={globalize.translate('LabelName')}
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            slotProps={{ htmlInput: { maxLength: 64 } }}
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button
                            variant='text'
                            onClick={() => setRenaming(undefined)}
                        >
                            {globalize.translate('ButtonCancel')}
                        </Button>
                        <Button
                            type='submit'
                            disabled={!newName.trim() || rename.isPending}
                        >
                            {globalize.translate('Save')}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>

            <Dialog open={!!deleting} onClose={() => setDeleting(undefined)}>
                <DialogTitle>
                    {globalize.translate('PasskeyDelete')}
                </DialogTitle>
                <DialogContent>
                    {deleting &&
                        globalize.translate(
                            'PasskeyDeleteConfirm',
                            deleting.Name
                        )}
                </DialogContent>
                <DialogActions>
                    <Button
                        variant='text'
                        onClick={() => setDeleting(undefined)}
                    >
                        {globalize.translate('ButtonCancel')}
                    </Button>
                    <Button
                        color='error'
                        disabled={remove.isPending}
                        onClick={() =>
                            deleting?.Id && remove.mutate(deleting.Id)
                        }
                    >
                        {globalize.translate('Delete')}
                    </Button>
                </DialogActions>
            </Dialog>
        </section>
    );
}
