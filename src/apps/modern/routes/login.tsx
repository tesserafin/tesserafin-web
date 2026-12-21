import DOMPurify from 'dompurify';
import markdownIt from 'markdown-it';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { appHost } from 'components/apphost';
import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import { AppFeature } from 'constants/appFeature';
import globalize from 'lib/globalize';
import ServerConnections from 'lib/serverConnections/ServerConnections';
import type { AuthenticationResult } from 'lib/tesserafin-sdk/generated/models/authentication-result';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import appSettings from 'scripts/settings/appSettings';
import Dashboard from 'utils/dashboard';

import { LoginView, type LoginUser } from '../features/login/LoginView';
import { QuickConnectPanel } from '../features/login/QuickConnectPanel';
import { usePasskeySignIn } from '../features/login/usePasskeySignIn';
import { useQuickConnectSignIn } from '../features/login/useQuickConnectSignIn';

const getClient = (serverId: string | null): ApiClient | undefined =>
    serverId
        ? ServerConnections.getOrCreateApiClient(serverId)
        : ServerConnections.currentApiClient();

/**
 * Where to go once signed in. `url` arrives on the sign-in address, so it is attacker-suppliable:
 * a value that does not decode is dropped, and its content is never logged (#75 / S4).
 */
const getTargetUrl = (url: string | null) => {
    if (url) {
        try {
            return decodeURIComponent(url);
        } catch {
            console.warn('[LoginPage] unable to decode url param');
        }
    }
    return '/home';
};

/** Branding's login disclaimer: Markdown with HTML, sanitised, links opened outside the app. */
const renderDisclaimer = (markdown: string) => {
    const html = DOMPurify.sanitize(
        markdownIt({ html: true }).render(markdown)
    );
    const holder = document.createElement('div');
    holder.innerHTML = html;
    for (const link of holder.querySelectorAll('a')) {
        link.rel = 'noopener noreferrer';
        link.target = '_blank';
    }
    return holder.innerHTML;
};

const errorMessage = (error: unknown) => {
    const status = (error as { status?: number } | undefined)?.status;
    if (status === 401) return globalize.translate('MessageInvalidUser');
    if (status === 403) return globalize.translate('MessageUnauthorizedUser');
    return globalize.translate('MessageUnableToConnectToServer');
};

export const LoginPage = () => {
    const [searchParams] = useSearchParams();
    const serverId = searchParams.get('serverid');
    const targetUrl = getTargetUrl(searchParams.get('url'));
    const client = useMemo(() => getClient(serverId), [serverId]);

    const [users, setUsers] = useState<LoginUser[]>();
    const [quickConnectEnabled, setQuickConnectEnabled] = useState(false);
    const [disclaimerHtml, setDisclaimerHtml] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    const onAuthenticated = useCallback(
        (result: AuthenticationResult) => {
            if (!client || !result.User?.Id || !result.AccessToken) return;
            Dashboard.onServerChanged(
                result.User.Id,
                result.AccessToken,
                client
            );
            Dashboard.navigate(targetUrl);
        },
        [client, targetUrl]
    );

    const quickConnect = useQuickConnectSignIn(client, onAuthenticated);
    const onPasskeyError = useCallback((failure: unknown) => {
        setError(errorMessage(failure));
    }, []);
    const passkey = usePasskeySignIn(
        client,
        onAuthenticated,
        onPasskeyError,
        users !== undefined
    );

    /*
     * The legacy layouts (TV until web#346) draw their header over the page: make it transparent
     * over the backdrop. `libraryMenu` reads the legacy header at import time, so the modern shell,
     * which has none, must never load it.
     */
    useEffect(() => {
        if (layoutManager.modern) return;
        let live = true;
        void import('scripts/libraryMenu').then(({ default: menu }) => {
            if (live) menu.setTransparentMenu(true);
        });
        return () => {
            live = false;
            void import('scripts/libraryMenu').then(({ default: menu }) =>
                menu.setTransparentMenu(false)
            );
        };
    }, []);

    useEffect(() => {
        if (!client) return;
        let live = true;

        client
            .getPublicUsers()
            .then((list) => {
                if (!live) return;
                setUsers(
                    list.flatMap((user) =>
                        user.Id && user.Name
                            ? [
                                  {
                                      id: user.Id,
                                      name: user.Name,
                                      hasPassword: user.HasPassword !== false,
                                      imageUrl: user.PrimaryImageTag
                                          ? client.getUserImageUrl(user.Id, {
                                                width: 300,
                                                tag: user.PrimaryImageTag,
                                                type: 'Primary'
                                            })
                                          : undefined
                                  }
                              ]
                            : []
                    )
                );
            })
            .catch(() => {
                if (live) setUsers([]);
            });

        client
            .getQuickConnectEnabled()
            .then((enabled) => {
                if (live) setQuickConnectEnabled(enabled === true);
            })
            .catch(() => {
                console.debug('[LoginPage] Quick Connect status unavailable');
            });

        client
            .getJSON(client.getUrl('Branding/Configuration'))
            .then((options: { LoginDisclaimer?: string | null }) => {
                if (live && options?.LoginDisclaimer) {
                    setDisclaimerHtml(
                        renderDisclaimer(options.LoginDisclaimer)
                    );
                }
            })
            .catch(() => {
                console.debug('[LoginPage] branding unavailable');
            });

        return () => {
            live = false;
        };
    }, [client]);

    const onSignIn = useCallback(
        (name: string, password: string, remember?: boolean) => {
            if (!client) return;
            if (remember !== undefined) appSettings.enableAutoLogin(remember);
            setError(undefined);
            setBusy(true);
            client
                .authenticateUserByName(name, password)
                .then((result) => {
                    setBusy(false);
                    onAuthenticated(result);
                })
                .catch((failure: unknown) => {
                    setBusy(false);
                    // Closing the temporary-password dialog (#606) is not an error.
                    if ((failure as { name?: string })?.name === 'AbortError') {
                        return;
                    }
                    setError(errorMessage(failure));
                });
        },
        [client, onAuthenticated]
    );

    return (
        <Page
            id='loginPage'
            className='standalonePage'
            isBackButtonEnabled={false}
            isNowPlayingBarEnabled={false}
            backDropType={['splashscreen']}
        >
            <LoginView
                users={users}
                onSignIn={onSignIn}
                rememberDefault={appSettings.enableAutoLogin()}
                busy={busy || passkey.busy}
                error={error}
                onForgotPassword={() => Dashboard.navigate('forgotpassword')}
                onSelectServer={
                    appHost.supports(AppFeature.MultiServer)
                        ? () => Dashboard.selectServer()
                        : undefined
                }
                quickConnect={
                    quickConnectEnabled ? (
                        <QuickConnectPanel
                            state={quickConnect.state}
                            onStart={quickConnect.start}
                            onCancel={quickConnect.cancel}
                            serverAddress={client?.serverAddress()}
                        />
                    ) : undefined
                }
                passkey={
                    passkey.available
                        ? {
                              onSignIn: () => {
                                  setError(undefined);
                                  passkey.signIn();
                              },
                              autofill: passkey.autofill
                          }
                        : undefined
                }
                disclaimerHtml={disclaimerHtml}
            />
        </Page>
    );
};

export default LoginPage;
