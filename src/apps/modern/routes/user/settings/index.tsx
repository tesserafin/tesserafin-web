import React, { type FC } from 'react';
import { useSearchParams } from 'react-router-dom';

import { appHost } from 'components/apphost';
import ExpertSwitch from 'components/ExpertSwitch';
import layoutManager from 'components/layoutManager';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import UserAvatar from 'components/UserAvatar';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import { usePasskeySupport } from 'hooks/usePasskeySupport';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';
import browser from 'scripts/browser';
import keyboardNavigation from 'scripts/keyboardNavigation';
import shell from 'scripts/shell';
import { Title } from 'ui';
import { MediaList, MediaRow } from 'ui/components/MediaList/MediaList';
import { usePresentation } from 'ui/presentation/PresentationContext';

import './settings.scss';

/** The settings of a person: one's own, or those of somebody an administrator looks after. */
const UserSettingsPage: FC = () => {
    const { api, user: self } = useApi();
    const [searchParams] = useSearchParams();
    const { data: users } = useUsers();
    const passkeys = usePasskeySupport(api);
    const { layout } = usePresentation().page.settings;

    const userId = searchParams.get('userId') || self?.Id;
    const isSelf = userId === self?.Id;
    const user = isSelf ? self : users?.find(({ Id }) => Id === userId);
    if (!user) return <Loading />;

    // Neither a gamepad to turn on, nor the smooth scrolling of a television.
    const hasControls =
        isSelf &&
        !browser.mobile &&
        (keyboardNavigation.canEnableGamepad() || layoutManager.tv);
    const title = globalize.translate('Settings');
    const at = (path: string) => `#/${path}?userId=${userId}`;

    return (
        <Page
            id='myPreferencesMenuPage'
            className='libraryPage userPreferencesPage noSecondaryNavPage'
            title={title}
        >
            <div className='rf-settings padded-left padded-right padded-bottom-page'>
                <header className='rf-settings__who'>
                    <UserAvatar user={user} size={64} />
                    <div>
                        <Title kind='page' level={1}>
                            {title}
                        </Title>
                        <span>{user.Name}</span>
                    </div>
                </header>
                <div data-rf-settings-layout={layout}>
                    <MediaList label={title}>
                        <MediaRow
                            icon='person'
                            title={globalize.translate('Profile')}
                            href={at('userprofile')}
                        />
                        {isSelf && passkeys && passkeys.kind !== 'off' && (
                            <MediaRow
                                icon='fingerprint'
                                title={globalize.translate('Passkeys')}
                                href='#/mypreferencespasskeys'
                            />
                        )}
                        <MediaRow
                            icon='palette'
                            title={globalize.translate('Appearance')}
                            href={at('appearance')}
                        />
                        <MediaRow
                            icon='tv'
                            title={globalize.translate('Display')}
                            href={at('mypreferencesdisplay')}
                        />
                        <MediaRow
                            icon='home'
                            title={globalize.translate('Home')}
                            href={at('mypreferenceshome')}
                        />
                        <MediaRow
                            icon='play_circle'
                            title={globalize.translate('TitlePlayback')}
                            href={at('mypreferencesplayback')}
                        />
                        <MediaRow
                            icon='closed_caption'
                            title={globalize.translate('Subtitles')}
                            href={at('mypreferencessubtitles')}
                        />
                        {hasControls && (
                            <MediaRow
                                icon='keyboard'
                                title={globalize.translate('Controls')}
                                href={at('mypreferencescontrols')}
                            />
                        )}
                        {appHost.supports(AppFeature.DownloadManagement) && (
                            <MediaRow
                                icon='download'
                                title={globalize.translate('DownloadManager')}
                                onSelect={shell.openDownloadManager}
                            />
                        )}
                        {appHost.supports(AppFeature.ClientSettings) && (
                            <MediaRow
                                icon='devices'
                                title={globalize.translate('ClientSettings')}
                                onSelect={shell.openClientSettings}
                            />
                        )}
                    </MediaList>
                </div>
                <ExpertSwitch />
            </div>
        </Page>
    );
};

export default UserSettingsPage;
