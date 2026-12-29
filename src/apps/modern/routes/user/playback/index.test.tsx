import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ExpertSwitch from 'components/ExpertSwitch';
import toast from 'components/toast/toast';
import appSettings from 'scripts/settings/appSettings';

import UserPlaybackPreferences from '.';

const mocks = vi.hoisted(() => {
    const users: Record<string, unknown> = {};
    return {
        users,
        published: vi.fn(),
        kept: new Map<string, unknown>(),
        client: {
            getCurrentUserId: () => 'me',
            getUser: vi.fn((id: string) =>
                Promise.resolve(structuredClone(users[id]))
            ),
            updateUserConfiguration: vi.fn(() => Promise.resolve())
        }
    };
});

vi.mock('hooks/useApi', () => ({
    useApi: () => ({ client: mocks.client, user: { Id: 'me' } })
}));
vi.mock('hooks/useCultures', () => ({
    useCultures: () => ({
        data: [{ ThreeLetterISOLanguageName: 'fra', DisplayName: 'French' }],
        isPending: false
    })
}));
vi.mock('components/Page', () => ({
    default: ({ children }: { children: React.ReactNode }) => children
}));
vi.mock('components/toast/toast', () => ({ default: vi.fn() }));
vi.mock('lib/serverConnections', () => ({ ServerConnections: {} }));
vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('utils/events', () => ({
    default: { on: vi.fn(), off: vi.fn(), trigger: mocks.published }
}));
vi.mock('scripts/settings/userSettings', () => {
    const setting =
        (name: string, unset: unknown) =>
        (...value: unknown[]) => {
            if (value.length) mocks.kept.set(name, value[0]);
            return mocks.kept.get(name) ?? unset;
        };
    class UserSettings {
        setUserInfo = () => Promise.resolve();
        allowedAudioChannels = setting('allowedAudioChannels', null);
        selectAudioNormalization = setting('normalization', 'TrackGain');
        enableCinemaMode = setting('cinema', true);
        enableNextVideoInfoOverlay = setting('nextVideo', true);
        skipBackLength = setting('back', 10_000);
        skipForwardLength = setting('forward', 30_000);
        stillWatchingPrompt = setting('stillWatching', 'default');
        get = (name: string) => mocks.kept.get(name);
        set = (name: string, value: unknown) => mocks.kept.set(name, value);
    }
    return { UserSettings, currentSettings: new UserSettings() };
});

const person = (id: string) => ({
    Id: id,
    Policy: {
        EnableAudioPlaybackTranscoding: true,
        EnableVideoPlaybackTranscoding: true
    },
    Configuration: {
        AudioLanguagePreference: '',
        EnableNextEpisodeAutoPlay: true,
        PlayDefaultAudioTrack: true,
        RememberAudioSelections: false,
        SubtitleMode: 'Smart'
    }
});

let root: Root;

const open = async (userId = 'me') => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => {
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter initialEntries={[`/?userId=${userId}`]}>
                    <ExpertSwitch />
                    <Link to='/?userId=child'>child</Link>
                    <UserPlaybackPreferences />
                </MemoryRouter>
            </QueryClientProvider>
        );
    });
};

const lists = () => [
    ...document.querySelectorAll<HTMLElement>('form [role="combobox"]')
];

const click = (element?: Element | null) =>
    act(async () => (element as HTMLElement).click());

const choose = async (label: string, choice: string) => {
    const list = lists().find((element) =>
        element.closest('.MuiFormControl-root')?.textContent?.startsWith(label)
    );
    await act(async () => {
        list?.dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true, button: 0 })
        );
    });
    await click(
        [...document.querySelectorAll('[role="option"]')].find(
            ({ textContent }) => textContent === choice
        )
    );
};

const signIns = () =>
    mocks.published.mock.calls.filter(
        ([, name]) => name === 'localusersignedin'
    );

const save = () => click(document.querySelector('button[type="submit"]'));

describe('the playback settings of a user', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        localStorage.clear();
        mocks.kept.clear();
        mocks.users.me = person('me');
        mocks.users.child = person('child');
        vi.clearAllMocks();
    });
    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
    });

    it('asks three questions, and the rest in expert mode', async () => {
        await open();
        expect(lists()).toHaveLength(2);
        expect(document.querySelectorAll('form [type=checkbox]')).toHaveLength(
            1
        );

        await click(document.querySelector('[role="switch"]'));
        expect(lists()).toHaveLength(14);
    });

    it('plays the chosen language, whatever the file marks as its default', async () => {
        await open();
        await choose('LabelAudioLanguagePreference', 'French');
        await save();

        expect(mocks.client.updateUserConfiguration).toHaveBeenCalledWith(
            'me',
            {
                ...person('me').Configuration,
                AudioLanguagePreference: 'fra',
                PlayDefaultAudioTrack: false,
                RememberSubtitleSelections: true
            }
        );
        expect(signIns()).toHaveLength(1);
    });

    it('keeps the settings that it does not show', async () => {
        mocks.kept.set('allowedAudioChannels', 2);
        mocks.kept.set('segmentTypeAction__Intro', 'Skip');
        await open();
        await save();

        expect(mocks.kept.get('allowedAudioChannels')).toBe(2);
        expect(mocks.kept.get('segmentTypeAction__Intro')).toBe('Skip');
        expect(
            appSettings.enableAutomaticBitrateDetection(false, 'Video')
        ).toBe(true);
    });

    it('keeps a quality for this browser', async () => {
        await open();
        await choose('VideoQualityAway', '4 Mbps');
        await save();

        expect(
            appSettings.enableAutomaticBitrateDetection(false, 'Video')
        ).toBe(false);
        expect(appSettings.maxStreamingBitrate(false, 'Video')).toBe(4_000_000);
    });

    it('changes somebody else without signing in as them', async () => {
        await open('child');
        expect(lists()).toHaveLength(1);
        await save();

        expect(mocks.client.updateUserConfiguration).toHaveBeenCalledWith(
            'child',
            expect.anything()
        );
        expect(signIns()).toHaveLength(0);
    });

    it('shows nothing of the user before while the next one loads', async () => {
        await open();
        let answer: (user: unknown) => void = () => undefined;
        mocks.client.getUser.mockReturnValueOnce(
            new Promise((resolve) => {
                answer = resolve;
            })
        );

        await click(document.querySelector('a'));
        expect(document.querySelector('form')).toBeNull();

        await act(async () => answer(person('child')));
        expect(lists()).toHaveLength(1);
    });

    it('says that the settings could not be loaded', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        mocks.client.getUser.mockRejectedValueOnce(new Error('403'));
        await open('child');

        expect(document.querySelector('[role="alert"]')).not.toBeNull();
    });

    it('says that the settings could not be saved', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        await open();
        mocks.client.updateUserConfiguration.mockRejectedValueOnce(
            new Error('500')
        );
        await save();

        expect(toast).toHaveBeenCalledExactlyOnceWith('ErrorDefault');
    });

    it('reads the help of a choice with its box', async () => {
        await open();
        await click(document.querySelector('[role="switch"]'));

        const helps = [
            ...document.querySelectorAll('form [type=checkbox]')
        ].flatMap((box) => box.getAttribute('aria-describedby') ?? []);
        expect(helps.length).toBeGreaterThan(0);
        for (const id of helps) {
            expect(document.getElementById(id)?.textContent).toBeTruthy();
        }
    });
});
