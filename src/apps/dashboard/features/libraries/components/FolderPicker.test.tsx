// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TesserafinApi } from 'lib/tesserafin-sdk';

import { FolderPicker } from './FolderPicker';

const { getDirectoryContents, getDrives } = vi.hoisted(() => ({
    getDirectoryContents: vi.fn(),
    getDrives: vi.fn()
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('lib/tesserafin-sdk/generated/api/environment-api', () => ({
    EnvironmentApi: class {
        getDirectoryContents = getDirectoryContents;
        getDrives = getDrives;
    }
}));

let root: Root;
const onPick = vi.fn();
const submit = () =>
    document.querySelector<HTMLButtonElement>('button[type="submit"]');
const pressSubmit = () => act(async () => submit()?.click());
const pressFolder = (name: string) =>
    act(async () =>
        [...document.querySelectorAll('button')]
            .find(({ textContent }) => textContent?.includes(name))
            ?.click()
    );
const waitForSubmit = (text: string) =>
    act(() =>
        vi.waitFor(() => {
            expect(submit()?.textContent).toBe(text);
            expect(submit()?.disabled).toBe(false);
        })
    );

describe('the folder picker', () => {
    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.clearAllMocks();
        getDrives.mockResolvedValue({
            data: [{ Name: 'media', Path: '/media' }]
        });
        getDirectoryContents.mockResolvedValue({ data: [] });
        root = createRoot(
            document.body.appendChild(document.createElement('div'))
        );
        await act(async () =>
            root.render(
                <QueryClientProvider client={new QueryClient()}>
                    <FolderPicker
                        api={{} as TesserafinApi}
                        onCancel={() => undefined}
                        onPick={onPick}
                    />
                </QueryClientProvider>
            )
        );
        await act(() =>
            vi.waitFor(() =>
                expect(document.body.textContent).toContain('media')
            )
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it('chooses the folder that it shows', async () => {
        expect(submit()?.disabled).toBe(true);
        await pressFolder('media');
        await waitForSubmit('WizardFolderChoose');
        await pressSubmit();
        expect(onPick).toHaveBeenCalledExactlyOnceWith('/media');
    });

    it('reads a folder again after a failure', async () => {
        getDirectoryContents.mockRejectedValueOnce(new Error('500'));
        await pressFolder('media');
        await waitForSubmit('WizardFolderOpen');
        expect(document.querySelector('[role="alert"]')).not.toBeNull();

        await pressSubmit();
        await waitForSubmit('WizardFolderChoose');
        expect(document.querySelector('[role="alert"]')).toBeNull();
        expect(onPick).not.toHaveBeenCalled();
    });
});
