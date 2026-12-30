import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TICKS_PER_SECOND } from 'constants/time';
import { MediaSegmentOrigin } from 'lib/tesserafin-sdk/generated/models/media-segment-origin';
import { MediaSegmentType } from 'lib/tesserafin-sdk/generated/models/media-segment-type';

import { SegmentDialog } from './SegmentDialog';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

const seconds = (value: number) => value * TICKS_PER_SECOND;
const detected = {
    Type: MediaSegmentType.Intro,
    Origin: MediaSegmentOrigin.Detected,
    StartTicks: seconds(12.4),
    EndTicks: seconds(70)
};

let root: Root;

async function open(...segments: (typeof detected)[]) {
    const api = {
        setSegmentTimes: vi.fn(() => Promise.resolve()),
        forgetSegmentTimes: vi.fn(() => Promise.resolve())
    };
    const onClose = vi.fn();
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () =>
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <SegmentDialog
                    api={api as never}
                    itemId='episode'
                    segments={segments}
                    onClose={onClose}
                />
            </QueryClientProvider>
        )
    );
    return { api, onClose };
}

const field = (label: string) =>
    [...document.querySelectorAll('label')].find((element) =>
        element.textContent?.startsWith(label)
    )?.control as HTMLInputElement;

const type = (label: string, value: string) =>
    act(async () => {
        const input = field(label);
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value'
        )?.set?.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });

const button = (name: string) =>
    [...document.querySelectorAll('button')].find(
        ({ textContent }) => textContent === name
    );

const press = (name: string) => act(async () => button(name)?.click());

const alertText = () => document.querySelector('[role="alert"]')?.textContent;

afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
});

describe('the intro and the credits of an episode', () => {
    it('shows what is known and sends what is typed', async () => {
        const { api, onClose } = await open(detected);
        expect(document.body.textContent).toContain(
            'MediaSegmentOrigin.Detected'
        );
        expect(field('SegmentStart').value).toBe('0:12');

        await type('SegmentEnd', '1:15');
        await press('Save');

        expect(api.setSegmentTimes).toHaveBeenCalledExactlyOnceWith({
            itemId: 'episode',
            type: MediaSegmentType.Intro,
            segmentTimesDto: { StartTicks: seconds(12), EndTicks: seconds(75) }
        });
        expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('sends nothing when the end comes before the start', async () => {
        const { api } = await open();
        await type('SegmentStart', '1:00');
        await type('SegmentEnd', '0:30');
        await press('Save');

        expect(alertText()).toBe('SegmentTimesError');
        expect(api.setSegmentTimes).not.toHaveBeenCalled();

        await type('SegmentEnd', '1:30');
        expect(alertText()).toBeUndefined();
    });

    it('says that there is no intro', async () => {
        const { api, onClose } = await open(detected);
        await press('SegmentNone');

        expect(api.setSegmentTimes).toHaveBeenCalledExactlyOnceWith({
            itemId: 'episode',
            type: MediaSegmentType.Intro,
            segmentTimesDto: { StartTicks: 0, EndTicks: 0 }
        });
        expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('leaves it to the server again', async () => {
        const { api, onClose } = await open(detected);
        await press('SegmentAutomatic');

        expect(api.forgetSegmentTimes).toHaveBeenCalledExactlyOnceWith({
            itemId: 'episode',
            type: MediaSegmentType.Intro
        });
        expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('corrects the credits apart from the intro', async () => {
        const { api } = await open(detected);
        await press('MediaSegmentType.Outro');
        expect(document.body.textContent).toContain('SegmentUnknown');
        expect(field('SegmentEnd').value).toBe('');

        await type('SegmentStart', '40:00');
        await type('SegmentEnd', '41:30');
        await press('Save');

        expect(api.setSegmentTimes).toHaveBeenCalledExactlyOnceWith({
            itemId: 'episode',
            type: MediaSegmentType.Outro,
            segmentTimesDto: {
                StartTicks: seconds(2400),
                EndTicks: seconds(2490)
            }
        });
    });

    it('keeps to the part that is being saved', async () => {
        const { api } = await open(detected);
        api.setSegmentTimes.mockReturnValue(new Promise(() => {}));
        await press('Save');
        await vi.waitFor(() => expect(button('Save')?.disabled).toBe(true));
        await press('MediaSegmentType.Outro');

        expect(field('SegmentEnd').value).toBe('1:10');
    });

    it('forgets a refusal with the part it was about', async () => {
        const { api } = await open(detected);
        api.setSegmentTimes.mockRejectedValue(new Error());
        await press('Save');
        await vi.waitFor(() => expect(alertText()).toBe('ErrorDefault'));
        await press('MediaSegmentType.Outro');

        expect(alertText()).toBeUndefined();
    });

    it.each([
        ['SegmentTimesOutside', 400],
        ['ErrorDefault', 500]
    ])('stays open and says %s after a %d', async (message, status) => {
        const { api, onClose } = await open(detected);
        api.setSegmentTimes.mockRejectedValue(
            new AxiosError('', '', undefined, undefined, {
                status
            } as never)
        );
        await press('Save');

        await vi.waitFor(() => expect(alertText()).toBe(message));
        expect(onClose).not.toHaveBeenCalled();
    });
});
