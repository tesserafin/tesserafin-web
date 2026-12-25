import React from 'react';
import { useUser } from 'hooks/api/useUser';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import globalize from 'lib/globalize';
import Stack from '@mui/material/Stack';
import { UserTab } from 'apps/dashboard/features/users/constants/userTab';
import Profile from 'apps/dashboard/features/users/components/Profile';
import Access from 'apps/dashboard/features/users/components/Access';
import ParentalControl from 'apps/dashboard/features/users/components/ParentalControl';
import Password from 'apps/dashboard/features/users/components/Password';
import Passkeys from 'apps/dashboard/features/users/components/Passkeys';
import Alert from '@mui/material/Alert';
import { Tabs } from 'ui/components/Tabs/Tabs';

const TABS = [
    [UserTab.Profile, 'Profile'],
    [UserTab.Access, 'TabAccess'],
    [UserTab.ParentalControl, 'TabParentalControl'],
    [UserTab.Password, 'HeaderPassword'],
    [UserTab.Passkeys, 'Passkeys']
] as const;

export const Component = () => {
    const navigate = useNavigate();
    const { userId, tab } = useParams();
    const { data: user, isPending, isError } = useUser({ userId });

    if (isPending) return <Loading />;

    return (
        <Page id='usersEditPage' title={user?.Name} className='type-interior'>
            <Box className='content-primary'>
                {isError ? (
                    <Alert severity='error' sx={{ marginBottom: 2 }}>
                        {globalize.translate('UsersEditPageError')}
                    </Alert>
                ) : (
                    <Stack spacing={2}>
                        <Typography variant='h1'>{user.Name}</Typography>
                        <Tabs
                            items={TABS.map(([id, name]) => ({
                                id,
                                label: globalize.translate(name)
                            }))}
                            value={TABS.findIndex(([id]) => id === tab)}
                            onChange={(_, { id }) =>
                                navigate(`/dashboard/users/${userId}/${id}`)
                            }
                            aria-label={user.Name ?? undefined}
                        />

                        {tab == UserTab.Profile && <Profile userDto={user} />}
                        {tab == UserTab.Access && (
                            <Access userId={user.Id || ''} />
                        )}
                        {tab == UserTab.ParentalControl && (
                            <ParentalControl userId={user.Id || ''} />
                        )}
                        {tab == UserTab.Password && <Password user={user} />}
                        {tab == UserTab.Passkeys && (
                            <Passkeys
                                userId={user.Id || ''}
                                userName={user.Name || ''}
                            />
                        )}
                    </Stack>
                )}
            </Box>
        </Page>
    );
};

Component.displayName = 'UsersEditPage';
