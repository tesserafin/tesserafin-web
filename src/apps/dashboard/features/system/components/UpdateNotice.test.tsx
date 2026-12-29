// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { UpdateReport } from 'lib/tesserafin-sdk/generated/models/update-report';

import UpdateNotice from './UpdateNotice';

const getUpdate = vi.hoisted(() => vi.fn());
const API = vi.hoisted(() => ({ api: { basePath: 'http://server' } }));

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join('|')})` : key
    }
}));
vi.mock('hooks/useApi', () => ({ useApi: () => API }));
vi.mock('lib/tesserafin-sdk', () => ({
    getSystemApi: () => ({ getUpdate })
}));

let container: HTMLDivElement;
let root: Root;

const show = async (update: UpdateReport) => {
    getUpdate.mockResolvedValue({ data: update });
    await act(async () => {
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <UpdateNotice />
                </MemoryRouter>
            </QueryClientProvider>
        );
    });
    await vi.waitFor(() => expect(getUpdate).toHaveBeenCalled());
    await act(async () => {
        await new Promise((done) => setTimeout(done, 0));
    });
};

describe('UpdateNotice', () => {
    beforeEach(() => {
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        getUpdate.mockReset();
    });

    it('names the newer version, what it changes and where to make a backup', async () => {
        await show({
            State: 'Available',
            Version: '0.4.0',
            NotesUrl: 'https://example.org/v0.4.0'
        });

        expect(container.textContent).toContain('ServerUpdateAvailable(0.4.0)');
        const links = [...container.querySelectorAll('a')];
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            'https://example.org/v0.4.0',
            '/dashboard/backups'
        ]);
    });

    it.each(['Current', 'Unreachable', 'Off'] as const)(
        'shows nothing when the state is %s',
        async (State) => {
            await show({ State });

            expect(container.textContent).toBe('');
        }
    );
});
