import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React from 'react';
import {
    type ActionFunctionArgs,
    Form,
    redirect,
    useActionData,
    useNavigation
} from 'react-router-dom';

import { SwitchField } from 'apps/dashboard/components/SwitchField';
import { useLibraryMediaFolders } from 'apps/dashboard/features/users/api/useLibraryMediaFolders';
import { AllOrSome } from 'apps/dashboard/features/users/components/Choices';
import { UserTab } from 'apps/dashboard/features/users/constants/userTab';
import { readLibraries } from 'apps/dashboard/features/users/utils/userForm';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/serverConnections';
import { getUserApi } from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';
import { getHttpStatus } from 'utils/httpStatus';

export const action = async ({ request }: ActionFunctionArgs) => {
    const api = ServerConnections.getTesserafinApi();
    if (!api) throw new Error('No Api instance available');

    const form = await request.formData();
    const users = getUserApi(api);
    let userId: string | undefined;

    try {
        const { data: user } = await users.createUserByName({
            createUserByName: {
                Name: form.get('Name')?.toString().trim() ?? '',
                Password: form.get('Password')?.toString(),
                MustUpdatePassword: form.has('MustUpdatePassword')
            }
        });
        userId = user.Id!;

        // A new user sees every library.
        const libraries = readLibraries(form);
        if (!libraries.EnableAllFolders) {
            try {
                await users.updateUserPolicy({
                    userId,
                    userPolicy: { ...user.Policy, ...libraries }
                });
            } catch (error) {
                try {
                    await users.deleteUser({ userId });
                } catch {
                    return { message: 'ErrorNewUserSeesEverything' };
                }
                throw error;
            }
        }
    } catch (error) {
        // Only the name can be refused: the rest of the form holds choices of this page.
        const isNameRefused = !userId && getHttpStatus(error) === 400;
        return { message: isNameRefused ? 'UserNameError' : 'ErrorDefault' };
    }

    return redirect(`/dashboard/users/${userId}/${UserTab.Profile}`);
};

export const Component = () => {
    const libraries = useLibraryMediaFolders({ isHidden: false });
    const navigation = useNavigation();
    const actionData = useActionData() as { message: string } | undefined;
    const title = globalize.translate('HeaderAddUser');

    if (libraries.isPending) return <Loading />;

    return (
        <Page id='newUserPage' title={title} className='type-interior'>
            <Box className='content-primary'>
                {libraries.isError ? (
                    <Alert severity='error'>
                        {globalize.translate('ErrorDefault')}
                    </Alert>
                ) : (
                    <Form method='POST'>
                        <Stack spacing={3}>
                            <Typography variant='h1'>{title}</Typography>

                            {navigation.state === 'idle' && actionData && (
                                <Alert severity='error'>
                                    {globalize.translate(actionData.message)}
                                </Alert>
                            )}

                            <TextField
                                required
                                name='Name'
                                label={globalize.translate('LabelName')}
                                slotProps={{
                                    htmlInput: { autoComplete: 'off' }
                                }}
                            />
                            <TextField
                                name='Password'
                                type='password'
                                label={globalize.translate('LabelPassword')}
                                slotProps={{
                                    htmlInput: { autoComplete: 'new-password' }
                                }}
                            />
                            <SwitchField
                                name='MustUpdatePassword'
                                label='RequirePasswordChange'
                            />
                            <AllOrSome
                                allName='EnableAllFolders'
                                someName='EnabledFolders'
                                label='AllLibraries'
                                help='UserLibrariesHelp'
                                choices={(libraries.data.Items ?? []).map(
                                    ({ Id, Name }) => ({
                                        id: Id ?? '',
                                        name: Name ?? ''
                                    })
                                )}
                                hasAll
                            />

                            <Button type='submit' size='large'>
                                {globalize.translate('ButtonAddUser')}
                            </Button>
                        </Stack>
                    </Form>
                )}
            </Box>
        </Page>
    );
};

Component.displayName = 'NewUserPage';
