// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { action, Component } from './index';

const { system } = vi.hoisted(() => ({
    system: {
        getConfiguration: vi.fn(),
        updateConfiguration: vi.fn(),
        updateNamedConfiguration: vi.fn()
    }
}));
const NETWORK = {
    EnableRemoteAccess: false,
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
    default: { translate: (key: string) => key }
}));
vi.mock('lib/serverConnections', () => ({
    ServerConnections: { getTesserafinApi: () => ({}) }
}));
vi.mock('lib/tesserafin-sdk', () => ({ getSystemApi: () => system }));
vi.mock('hooks/useConfiguration', () => ({
    QUERY_KEY: 'Configuration',
    useConfiguration: () => loaded({ RemoteClientBitrateLimit: 8_500_000 })
}));
vi.mock('hooks/useNamedConfiguration', () => ({
    QUERY_KEY: 'NamedConfiguration',
    useNamedConfiguration: () => loaded(NETWORK)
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
        expect(isShown('InternalHttpPort')).toBe(false);
        expect(isShown('BitrateLimit')).toBe(false);
    });

    it('opens the server to the outside, and keeps what it does not show', async () => {
        await show();
        await act(async () => find('[name="EnableRemoteAccess"]')?.click());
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
});
