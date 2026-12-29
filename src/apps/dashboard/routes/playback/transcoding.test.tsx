// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ExpertSwitch from 'components/ExpertSwitch';

import { Component } from './transcoding';

const CONFIG = vi.hoisted(() => ({
    EnableHardwareEncoding: true,
    HardwareAccelerationType: 'vaapi',
    VaapiDevice: '/dev/dri/renderD129',
    H264Crf: 20
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('hooks/useNamedConfiguration', () => ({
    QUERY_KEY: 'NamedConfiguration',
    useNamedConfiguration: () => ({ data: CONFIG })
}));
vi.mock('components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => children
}));
vi.mock('components/directorybrowser/directorybrowser', () => ({
    default: class {}
}));
vi.mock('lib/serverConnections', () => ({ ServerConnections: {} }));

let container: HTMLDivElement;
let root: Root;
const save = vi.fn();

const names = () =>
    [...container.querySelectorAll('form [name]')].map((field) =>
        field.getAttribute('name')
    );

const click = (selector: string) =>
    act(async () => {
        container.querySelector<HTMLElement>(selector)?.click();
    });

describe('the page of video conversion', () => {
    beforeEach(async () => {
        localStorage.clear();
        save.mockReset();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
        const router = createMemoryRouter([
            {
                path: '/',
                element: (
                    <>
                        <ExpertSwitch />
                        <Component />
                    </>
                ),
                action: async ({ request }) => {
                    save(await request.json());
                    return { isSaved: true };
                }
            }
        ]);
        await act(async () => root.render(<RouterProvider router={router} />));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('asks one thing, and keeps the rest when it saves', async () => {
        expect(names()).toEqual(['EnableHardwareEncoding']);

        await click('[name="EnableHardwareEncoding"]');
        await click('button[type="submit"]');

        await vi.waitFor(() =>
            expect(save).toHaveBeenCalledWith({
                ...CONFIG,
                EnableHardwareEncoding: false
            })
        );
    });

    it('shows the rest in expert mode', async () => {
        await click('[role="switch"], [type="checkbox"]');

        expect(names()).toEqual([
            'EnableHardwareEncoding',
            'HardwareAccelerationType',
            'VaapiDevice',
            'EncodingThreadCount',
            'TranscodingTempPath',
            'FallbackFontPath',
            'EncoderPreset',
            'H265Crf',
            'H264Crf'
        ]);

        // Without the card, how to reach it does not matter.
        await click('[name="EnableHardwareEncoding"]');
        expect(names()).not.toContain('HardwareAccelerationType');
        expect(names()).not.toContain('VaapiDevice');
    });

    // The server answers an empty quality with an error.
    it('does not send a quality left empty', async () => {
        await click('[role="switch"], [type="checkbox"]');
        await click('button[type="submit"]');

        const empty = container.querySelector<HTMLInputElement>(
            '[name="H265Crf"]'
        );
        expect(empty?.validity.valueMissing).toBe(true);
        expect(save).not.toHaveBeenCalled();
    });
});
