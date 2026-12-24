import Alert from '@mui/material/Alert';
import Button from 'ui/components/Button/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { describePasskey } from 'lib/passkeys/describe';
import type { PasskeyDto } from 'lib/tesserafin-sdk/generated/models/passkey-dto';
import { loadPasskeysApi } from 'lib/tesserafin-sdk/httpApis';

const QUERY_KEY = ['Passkeys', 'User'] as const;

type Confirm = { kind: 'one'; passkey: PasskeyDto } | { kind: 'all' };

/**
 * Dashboard → Users → a user → Passkeys (RFC-0012 §5.4): what the user signs in with, and revoking one or
 * all of them, for a lost phone or a left job. Shown whether or not passkeys are on, so they can be
 * revoked after turning them off. Never shows a key.
 */
export default function Passkeys({
    userId,
    userName
}: Readonly<{ userId: string; userName: string }>) {
    const { api } = useApi();
    const queryClient = useQueryClient();
    const [confirm, setConfirm] = useState<Confirm>();

    const {
        data: passkeys,
        isPending,
        isError
    } = useQuery({
        queryKey: [...QUERY_KEY, userId],
        queryFn: async ({ signal }) =>
            (
                await (
                    await loadPasskeysApi(api!)
                ).getUserPasskeys({ userId }, { signal })
            ).data,
        enabled: !!api,
        // Always current, and not kept (the query cache is persisted) once the page is left.
        staleTime: 0,
        gcTime: 0
    });

    const revoke = useMutation({
        mutationFn: async (target: Confirm) => {
            const passkeysApi = await loadPasskeysApi(api!);
            if (target.kind === 'all') {
                await passkeysApi.revokeAllUserPasskeys({ userId });
            } else if (target.passkey.Id) {
                await passkeysApi.revokeUserPasskey({
                    userId,
                    passkeyId: target.passkey.Id
                });
            }
        },
        onSuccess: () => {
            setConfirm(undefined);
            void queryClient.invalidateQueries({
                queryKey: [...QUERY_KEY, userId]
            });
        }
    });

    if (isPending) return null;

    return (
        <Stack spacing={2} className='rf-user-passkeys'>
            {(isError || revoke.isError) && (
                <Alert severity='error'>
                    {globalize.translate('PasskeyActionFailed')}
                </Alert>
            )}
            {passkeys?.length === 0 && (
                <p>{globalize.translate('PasskeyUserNone')}</p>
            )}
            {!!passkeys?.length && (
                <>
                    <List>
                        {passkeys.map((p) => (
                            <ListItem
                                key={p.Id}
                                data-rf-passkey={p.Id}
                                secondaryAction={
                                    <Button
                                        color='error'
                                        variant='text'
                                        aria-label={`${globalize.translate('PasskeyRevoke')}: ${p.Name}`}
                                        onClick={() =>
                                            setConfirm({
                                                kind: 'one',
                                                passkey: p
                                            })
                                        }
                                    >
                                        {globalize.translate('PasskeyRevoke')}
                                    </Button>
                                }
                            >
                                <ListItemText
                                    primary={
                                        <>
                                            {p.Name}{' '}
                                            {p.IsSynced && (
                                                <Chip
                                                    size='small'
                                                    label={globalize.translate(
                                                        'PasskeySynced'
                                                    )}
                                                />
                                            )}
                                        </>
                                    }
                                    secondary={describePasskey(p)}
                                />
                            </ListItem>
                        ))}
                    </List>
                    <div>
                        <Button
                            color='error'
                            variant='outlined'
                            onClick={() => setConfirm({ kind: 'all' })}
                        >
                            {globalize.translate('PasskeyRevokeAll')}
                        </Button>
                    </div>
                </>
            )}

            <Dialog open={!!confirm} onClose={() => setConfirm(undefined)}>
                <DialogTitle>
                    {globalize.translate(
                        confirm?.kind === 'all'
                            ? 'PasskeyRevokeAll'
                            : 'PasskeyRevoke'
                    )}
                </DialogTitle>
                <DialogContent>
                    {confirm?.kind === 'all'
                        ? globalize.translate(
                              'PasskeyRevokeAllConfirm',
                              userName
                          )
                        : confirm &&
                          globalize.translate(
                              'PasskeyRevokeConfirm',
                              confirm.passkey.Name ?? '',
                              userName
                          )}
                </DialogContent>
                <DialogActions>
                    <Button
                        variant='text'
                        onClick={() => setConfirm(undefined)}
                    >
                        {globalize.translate('ButtonCancel')}
                    </Button>
                    <Button
                        color='error'
                        disabled={revoke.isPending}
                        onClick={() => confirm && revoke.mutate(confirm)}
                    >
                        {globalize.translate('PasskeyRevoke')}
                    </Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}
