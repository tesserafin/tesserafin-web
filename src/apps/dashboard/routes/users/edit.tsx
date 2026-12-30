import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React from 'react';
import {
    type ActionFunctionArgs,
    useNavigate,
    useParams
} from 'react-router-dom';

import Passkeys from 'apps/dashboard/features/users/components/Passkeys';
import Password from 'apps/dashboard/features/users/components/Password';
import Profile, {
    type ProfileActionData
} from 'apps/dashboard/features/users/components/Profile';
import { UserTab } from 'apps/dashboard/features/users/constants/userTab';
import {
    hasImpossibleHours,
    readPolicy
} from 'apps/dashboard/features/users/utils/userForm';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { QUERY_KEY as USER_QUERY_KEY, useUser } from 'hooks/api/useUser';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getUserApi } from 'lib/tesserafin-sdk';
import { Tabs } from 'ui/components/Tabs/Tabs';
import { getHttpStatus } from 'utils/httpStatus';
import { queryClient } from 'utils/query/queryClient';

const TABS = [
    [UserTab.Profile, 'Profile'],
    [UserTab.Password, 'HeaderPassword'],
    [UserTab.Passkeys, 'Passkeys']
] as const;

const failed = (message: string): ProfileActionData => ({
    isSaved: false,
    message
});

export const action = async ({ params, request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const userId = params.userId!;
    const form = await request.formData();
    const name = form.get('Name')?.toString().trim() ?? '';
    const users = getUserApi(api);

    try {
        const { data: user } = await users.getUserById({ userId });
        const policy = readPolicy(form, user.Policy ?? {});
        if (hasImpossibleHours(policy)) {
            return failed('ErrorStartHourGreaterThanEnd');
        }

        try {
            await users.updateUserPolicy({ userId, userPolicy: policy });
        } catch (error) {
            switch (getHttpStatus(error)) {
                case 400:
                    return failed('AdministratorNeedsPassword');
                case 403:
                    return failed('LastUserError');
                default:
                    throw error;
            }
        }

        if (name !== user.Name) {
            try {
                await users.updateUser({
                    userId,
                    userDto: { ...user, Name: name }
                });
            } catch {
                return failed('UserNameError');
            }
        }
    } catch {
        return failed('ErrorDefault');
    } finally {
        await queryClient.invalidateQueries({
            queryKey: [USER_QUERY_KEY, userId]
        });
    }

    return { isSaved: true, message: 'SettingsSaved' };
};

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

                        {/* The fields start again when the server holds something else than what they show. */}
                        {tab == UserTab.Profile && (
                            <Profile
                                key={JSON.stringify([user.Name, user.Policy])}
                                user={user}
                            />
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
