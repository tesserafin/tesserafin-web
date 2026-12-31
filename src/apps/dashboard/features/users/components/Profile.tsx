import Alert from '@mui/material/Alert';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import React, { type FC, useState } from 'react';
import {
    Form,
    Link as RouterLink,
    useActionData,
    useNavigation
} from 'react-router-dom';

import { SwitchField } from 'apps/dashboard/components/SwitchField';
import { useDevices } from 'apps/dashboard/features/devices/api/useDevices';
import { useLibraryMediaFolders } from 'apps/dashboard/features/users/api/useLibraryMediaFolders';
import { useParentalRatings } from 'apps/dashboard/features/users/api/useParentalRatings';
import {
    listAges,
    toMegabits,
    UNRATED
} from 'apps/dashboard/features/users/utils/userForm';
import Loading from 'components/loading/LoadingComponent';
import { useExpertMode } from 'hooks/useExpertMode';
import { useNamedConfiguration } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';
import type {
    LiveTvOptions,
    NetworkConfiguration,
    UserDto,
    UserPolicy
} from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';

import { AllOrSome, type Choice, Ticks } from './Choices';
import { Schedules } from './Schedules';

/** What the server answered: the name of the text that tells it. */
export interface ProfileActionData {
    isSaved: boolean;
    message: string;
}

const TextSetting: FC<TextFieldProps & { label: string; help: string }> = ({
    label,
    help,
    ...props
}) => (
    <TextField
        {...props}
        label={globalize.translate(label)}
        helperText={globalize.translate(help)}
    />
);

interface FieldsProps {
    policy: UserPolicy;
    isAdministrator: boolean;
    libraries: Choice[];
}

/** What few servers need: the page is complete without it. */
const ExpertFields: FC<FieldsProps & { devices: Choice[] }> = ({
    policy,
    isAdministrator,
    libraries,
    devices
}) => (
    <>
        {!policy.EnableContentDeletion && (
            <FormControl>
                <FormLabel>
                    {globalize.translate('HeaderAllowMediaDeletionFrom')}
                </FormLabel>
                <Ticks
                    name='EnableContentDeletionFromFolders'
                    label={globalize.translate('HeaderAllowMediaDeletionFrom')}
                    choices={libraries}
                    isTicked={(id) =>
                        !!policy.EnableContentDeletionFromFolders?.includes(id)
                    }
                />
            </FormControl>
        )}
        <SwitchField
            name='IsHidden'
            label='OptionHideUser'
            help='OptionHideUserFromLoginHelp'
            isOn={policy.IsHidden}
        />
        <SwitchField
            name='EnableRemoteControlOfOtherUsers'
            label='OptionAllowRemoteControlOthers'
            isOn={policy.EnableRemoteControlOfOtherUsers}
        />
        <SwitchField
            name='EnableCollectionManagement'
            label='AllowCollectionManagement'
            isOn={policy.EnableCollectionManagement}
        />
        <SwitchField
            name='EnableContentPackManagement'
            label='AllowContentPackManagement'
            isOn={policy.EnableContentPackManagement}
        />
        <SwitchField
            name='EnableSubtitleManagement'
            label='AllowSubtitleManagement'
            isOn={policy.EnableSubtitleManagement}
        />
        <TextSetting
            label='LabelRemoteClientBitrateLimit'
            help='LabelUserRemoteClientBitrateLimitHelp'
            name='BitrateLimit'
            type='number'
            slotProps={{ htmlInput: { min: 0, max: 2147.25, step: 'any' } }}
            defaultValue={toMegabits(policy.RemoteClientBitrateLimit) || ''}
        />
        <TextSetting
            label='LabelUserMaxActiveSessions'
            help='OptionMaxActiveSessionsHelp'
            name='MaxActiveSessions'
            type='number'
            slotProps={{ htmlInput: { min: 0 } }}
            defaultValue={policy.MaxActiveSessions}
        />
        <TextSetting
            label='LabelUserLoginAttemptsBeforeLockout'
            help='OptionLoginAttemptsBeforeLockoutHelp'
            name='LoginAttemptsBeforeLockout'
            type='number'
            slotProps={{ htmlInput: { min: -1 } }}
            defaultValue={policy.LoginAttemptsBeforeLockout}
        />
        <TextSetting
            label='LabelAllowContentWithTags'
            help='AllowedTagsHelp'
            name='AllowedTags'
            multiline
            minRows={2}
            defaultValue={policy.AllowedTags?.join('\n')}
        />
        <TextSetting
            label='LabelBlockContentWithTags'
            help='BlockedTagsHelp'
            name='BlockedTags'
            multiline
            minRows={2}
            defaultValue={policy.BlockedTags?.join('\n')}
        />
        <FormControl>
            <FormLabel>
                {globalize.translate('HeaderBlockItemsWithNoRating')}
            </FormLabel>
            <Ticks
                name='BlockUnratedItems'
                label={globalize.translate('HeaderBlockItemsWithNoRating')}
                choices={UNRATED.map(([id, name]) => ({
                    id,
                    name: globalize.translate(name)
                }))}
                isTicked={(id) =>
                    !!policy.BlockUnratedItems?.some((item) => item === id)
                }
            />
        </FormControl>
        {/* An administrator uses any device, at any time. */}
        <Stack
            spacing={3}
            sx={isAdministrator ? { display: 'none' } : undefined}
        >
            <AllOrSome
                allName='EnableAllDevices'
                someName='EnabledDevices'
                label='OptionEnableAccessFromAllDevices'
                help='DeviceAccessHelp'
                choices={devices}
                hasAll={policy.EnableAllDevices}
                chosen={policy.EnabledDevices}
            />
            <Schedules saved={policy.AccessSchedules ?? []} />
        </Stack>
    </>
);

/** What a user may see and do. */
const Profile: FC<{ user: UserDto }> = ({ user }) => {
    const policy = user.Policy ?? {};
    const libraries = useLibraryMediaFolders({ isHidden: false });
    const ratings = useParentalRatings();
    const devices = useDevices({});
    const network = useNamedConfiguration<NetworkConfiguration>('network');
    const liveTv = useNamedConfiguration<LiveTvOptions>('livetv');
    const [isExpert] = useExpertMode();
    const [isAdministrator, setIsAdministrator] = useState(
        !!policy.IsAdministrator
    );
    const navigation = useNavigation();
    const actionData = useActionData() as ProfileActionData | undefined;

    const queries = [libraries, ratings, devices, network, liveTv];
    if (queries.some(({ isPending }) => isPending)) return <Loading />;
    // Without one of the lists, saving would forget what was chosen in it.
    if (!libraries.data || !ratings.data || !devices.data) {
        return (
            <Alert severity='error'>
                {globalize.translate('UsersEditPageError')}
            </Alert>
        );
    }

    const libraryChoices = (libraries.data.Items ?? []).map(({ Id, Name }) => ({
        id: Id ?? '',
        name: Name ?? ''
    }));
    const { ages, current } = listAges(ratings.data, policy);

    return (
        <Form method='POST'>
            <Stack spacing={3}>
                {navigation.state !== 'submitting' && actionData && (
                    <Alert severity={actionData.isSaved ? 'success' : 'error'}>
                        {globalize.translate(actionData.message)}
                    </Alert>
                )}
                {policy.IsDisabled && (
                    <Alert severity='warning'>
                        {globalize.translate(
                            'HeaderThisUserIsCurrentlyDisabled'
                        )}
                    </Alert>
                )}
                <Link
                    component={RouterLink}
                    to={`/mypreferencesmenu?userId=${user.Id}`}
                >
                    {globalize.translate('ButtonEditOtherUserPreferences')}
                </Link>

                <TextField
                    required
                    name='Name'
                    label={globalize.translate('LabelName')}
                    defaultValue={user.Name}
                />
                <SwitchField
                    name='IsAdministrator'
                    label='OptionAllowUserToManageServer'
                    isOn={policy.IsAdministrator}
                    onChange={setIsAdministrator}
                />
                <AllOrSome
                    allName='EnableAllFolders'
                    someName='EnabledFolders'
                    label='AllLibraries'
                    help='UserLibrariesHelp'
                    choices={libraryChoices}
                    hasAll={policy.EnableAllFolders}
                    chosen={policy.EnabledFolders}
                />
                <TextField
                    select
                    name='MaxAge'
                    label={globalize.translate('LabelMaxParentalRating')}
                    helperText={globalize.translate('MaxParentalRatingHelp')}
                    defaultValue={current}
                    slotProps={{
                        select: { displayEmpty: true },
                        inputLabel: { shrink: true }
                    }}
                >
                    <MenuItem value=''>
                        {globalize.translate('NoLimit')}
                    </MenuItem>
                    {ages.map(({ value, label }) => (
                        <MenuItem key={value} value={value}>
                            {label}
                        </MenuItem>
                    ))}
                </TextField>
                <SwitchField
                    name='EnableContentDeletion'
                    label='UserMayDelete'
                    help='UserMayDeleteHelp'
                    isOn={policy.EnableContentDeletion}
                />
                <SwitchField
                    name='EnableContentDownloading'
                    label='OptionAllowContentDownload'
                    help='OptionAllowContentDownloadHelp'
                    isOn={policy.EnableContentDownloading}
                />

                {/* Hidden, all that follows still gives its value back to the server. */}
                <Stack
                    sx={
                        network.data?.EnableRemoteAccess
                            ? undefined
                            : { display: 'none' }
                    }
                >
                    <SwitchField
                        name='EnableRemoteAccess'
                        label='AllowRemoteAccess'
                        help='AllowRemoteAccessHelp'
                        isOn={policy.EnableRemoteAccess}
                    />
                </Stack>
                <Stack
                    spacing={3}
                    sx={
                        liveTv.data?.TunerHosts?.length
                            ? undefined
                            : { display: 'none' }
                    }
                >
                    <SwitchField
                        name='EnableLiveTvAccess'
                        label='OptionAllowBrowsingLiveTv'
                        isOn={policy.EnableLiveTvAccess}
                    />
                    <SwitchField
                        name='EnableLiveTvManagement'
                        label='OptionAllowManageLiveTv'
                        isOn={policy.EnableLiveTvManagement}
                    />
                </Stack>
                <Stack
                    spacing={3}
                    sx={isExpert ? undefined : { display: 'none' }}
                >
                    <ExpertFields
                        policy={policy}
                        isAdministrator={isAdministrator}
                        libraries={libraryChoices}
                        devices={(devices.data.Items ?? []).map(
                            ({ Id, Name, CustomName, AppName }) => ({
                                id: Id ?? '',
                                name: [CustomName || Name, AppName]
                                    .filter(Boolean)
                                    .join(' - ')
                            })
                        )}
                    />
                </Stack>

                {/* The server refuses to disable an administrator. */}
                {!isAdministrator && (
                    <SwitchField
                        name='IsDisabled'
                        label='OptionDisableUser'
                        help='OptionDisableUserHelp'
                        isOn={policy.IsDisabled}
                    />
                )}

                <Button type='submit' size='large'>
                    {globalize.translate('Save')}
                </Button>
            </Stack>
        </Form>
    );
};

export default Profile;
