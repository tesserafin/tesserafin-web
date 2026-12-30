// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type NetworkConfiguration,
    type RemoteAccessInfo,
    RemoteAccessProblem,
    RemoteAccessState
} from 'lib/tesserafin-sdk';

import { action, Component } from './index';

const { system, remoteAccess, saved } = vi.hoisted(() => ({
    system: {
        getConfiguration: vi.fn(),
        updateConfiguration: vi.fn(),
        updateNamedConfiguration: vi.fn()
    },
    remoteAccess: { info: {} as RemoteAccessInfo, retry: vi.fn() },
    saved: { network: {} as NetworkConfiguration }
}));
const NETWORK = {
    EnableRemoteAccess: false,
    Domain: '',
    InternalHttpPort: 8096,
    InternalHttpsPort: 8920,
    BaseUrl: '/media',
    CertificatePath: '/etc/own.pfx',
    CertificatePassword: ' secret ',
    KnownProxies: ['10.0.0.2', 'proxy'],
    LocalNetworkSubnets: ['192.168.1.0/24']
};
const loaded = (data: unknown) => ({ data, isPending: false, isError: false });

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...values: unknown[]) =>
            [key, ...values].join(' ')
    }
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    getSystemApi: () => system
}));
vi.mock('apps/dashboard/features/networking/api/useRemoteAccess', () => ({
    QUERY_KEY: 'RemoteAccess',
    useRemoteAccess: () => ({ data: remoteAccess.info }),
    useRetryRemoteAccess: () => ({ mutate: remoteAccess.retry })
}));
vi.mock('hooks/useConfiguration', () => ({
    QUERY_KEY: 'Configuration',
    useConfiguration: () => loaded({ RemoteClientBitrateLimit: 8_500_000 })
}));
vi.mock('hooks/useNamedConfiguration', () => ({
    QUERY_KEY: 'NamedConfiguration',
    useNamedConfiguration: () => loaded(saved.network)
}));
vi.mock('utils/query/queryClient', () => ({
    queryClient: { invalidateQueries: () => Promise.resolve() }
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => <div>{children}</div>
}));
vi.mock('components/loading/LoadingComponent', () => ({
    default: () => <div />
}));

let root: Root;
const find = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const save = () =>
    act(async () => find<HTMLButtonElement>('button[type="submit"]')?.click());
const waitForAlert = (text: string) =>
    act(() =>
        vi.waitFor(() => expect(document.body.textContent).toContain(text))
    );
const isShown = (name: string) => {
    let element: Element | null = find(`[name="${name}"]`);
    if (!element) throw new Error(`${name} is not on the page`);
    for (; element; element = element.parentElement) {
        if (getComputedStyle(element).display === 'none') return false;
    }
    return true;
};

describe('the network page', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        localStorage.clear();
        vi.clearAllMocks();
        saved.network = NETWORK;
        system.getConfiguration.mockResolvedValue({
            data: { ServerName: 'Home' }
        });
        system.updateConfiguration.mockResolvedValue({});
        system.updateNamedConfiguration.mockResolvedValue({});
        root = createRoot(
            document.body.appendChild(document.createElement('div'))
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    const show = () =>
        act(async () =>
            root.render(
                <RouterProvider
                    router={createMemoryRouter([
                        { path: '/', action, element: <Component /> }
                    ])}
                />
            )
        );

    it('asks one question', async () => {
        await show();
        expect(isShown('EnableRemoteAccess')).toBe(true);
        expect(isShown('Domain')).toBe(false);
        expect(isShown('InternalHttpPort')).toBe(false);
        expect(isShown('BitrateLimit')).toBe(false);
    });

    it('opens the server to the outside, and keeps what it does not show', async () => {
        await show();
        await act(async () => find('[name="EnableRemoteAccess"]')?.click());
        expect(isShown('Domain')).toBe(true);
        await save();
        await waitForAlert('SettingsSaved');

        expect(system.updateNamedConfiguration).toHaveBeenCalledExactlyOnceWith(
            {
                key: 'network',
                body: { ...NETWORK, EnableRemoteAccess: true }
            }
        );
        expect(system.updateConfiguration).toHaveBeenCalledExactlyOnceWith({
            serverConfiguration: {
                ServerName: 'Home',
                RemoteClientBitrateLimit: 8_500_000
            }
        });
    });

    it('shows the rest in expert mode', async () => {
        localStorage.setItem('expertMode', 'true');
        await show();
        expect(isShown('InternalHttpPort')).toBe(true);
        expect(isShown('BitrateLimit')).toBe(true);
    });

    it('says so when the server refuses, and saves nothing more', async () => {
        system.updateNamedConfiguration.mockRejectedValue(new Error('400'));
        await show();
        await save();
        await waitForAlert('NetworkingSaveError');
        expect(system.updateConfiguration).not.toHaveBeenCalled();
    });

    it('saves nothing when it cannot read what it must keep', async () => {
        system.getConfiguration.mockRejectedValue(new Error('500'));
        await show();
        await save();
        await waitForAlert('NetworkingSaveError');
        expect(system.updateNamedConfiguration).not.toHaveBeenCalled();
    });

    it.each([
        ['https://media.example.org:443/web/', 'media.example.org'],
        ['media.example.org:8920', 'media.example.org'],
        ['media.example.org?from=mail#top', 'media.example.org'],
        // The server refuses it, and says so.
        ['https://[2001:db8::1]:8920/web', '[2001:db8::1]']
    ])('takes the domain out of the address %s', async (address, domain) => {
        saved.network = {
            ...NETWORK,
            EnableRemoteAccess: true,
            Domain: address
        };
        remoteAccess.info = { State: RemoteAccessState.Preparing };
        await show();
        await save();
        await waitForAlert('SettingsSaved');
        expect(
            system.updateNamedConfiguration.mock.calls[0][0].body.Domain
        ).toBe(domain);
    });

    describe('once it is open to the outside', () => {
        const showState = async (info: RemoteAccessInfo) => {
            saved.network = { ...NETWORK, EnableRemoteAccess: true };
            remoteAccess.info = { Port: 8920, ...info };
            await show();
            return document.body.textContent ?? '';
        };

        it('gives the address to use', async () => {
            const text = await showState({
                State: RemoteAccessState.Ready,
                Address: 'https://203.0.113.5'
            });
            expect(text).toContain('RemoteAccessReady');
            expect(find('a[href="https://203.0.113.5"]')).not.toBeNull();
            expect(text).not.toContain('RemoteAccessRouterHelp');
        });

        it('says what to do in the router until it is reached', async () => {
            const text = await showState({
                State: RemoteAccessState.Preparing
            });
            expect(text).toContain('RemoteAccessPreparing');
            expect(text).toContain(
                'RemoteAccessRouterHelp RemoteAccessThisServer 8920'
            );
        });

        it('says what is wrong, and tries again when asked', async () => {
            const text = await showState({
                State: RemoteAccessState.Failed,
                Problem: RemoteAccessProblem.Unreachable,
                Detail: 'Timeout during connect',
                NextAttempt: '2027-01-01T12:00:00Z'
            });
            expect(text).toContain('RemoteAccessUnreachable');
            expect(text).not.toContain('Timeout during connect');

            const button = [...document.querySelectorAll('button')].find(
                (x) => x.textContent === 'RemoteAccessTryNow'
            );
            await act(async () => button?.click());
            expect(remoteAccess.retry).toHaveBeenCalledOnce();
        });

        it('keeps the address while it cannot renew the certificate', async () => {
            const text = await showState({
                State: RemoteAccessState.Ready,
                Address: 'https://media.example.org',
                Expires: '2027-01-05T12:00:00Z',
                Problem: RemoteAccessProblem.DomainNotFound,
                NextAttempt: '2027-01-01T12:00:00Z'
            });
            expect(text).toContain('https://media.example.org');
            expect(text).toContain('RemoteAccessNotRenewed');
            expect(text).toContain('RemoteAccessDomainNotFound');
        });

        it('leaves the router alone behind a proxy', async () => {
            const text = await showState({
                State: RemoteAccessState.ReverseProxy
            });
            expect(text).toContain('RemoteAccessReverseProxy');
            expect(text).not.toContain('RemoteAccessRouterHelp');
        });
    });
});
