/** The rules of the Item Details page that its description per kind of item does not state. */
import { act } from 'react';
import { describe, expect, it } from 'vitest';

import {
    actionButton,
    actionsOf,
    choose,
    click,
    lastCall,
    mountItem,
    requestsOf,
    sectionsOf,
    settle,
    unmountPage
} from './support/harness';
import { calls, confirm } from './support/outside';

const reads = (target: string) =>
    calls.filter((call) => call.target === target).length;

const errorOf = (view: HTMLElement) =>
    view.querySelector('[data-rf-slot="state-error"]');

describe('permissions', () => {
    it('lets an administrator split versions, when some were grouped', async () => {
        const admin = await mountItem('movie-grouped-admin');
        expect(actionsOf(admin.view)).toContain('btnSplitVersions');
        const regular = await mountItem('movie-grouped-regular');
        expect(actionsOf(regular.view)).not.toContain('btnSplitVersions');
        const ungrouped = await mountItem('movie');
        expect(actionsOf(ungrouped.view)).not.toContain('btnSplitVersions');
    });

    it('keeps the timers to who may manage live TV', async () => {
        const recording = await mountItem('recording');
        expect(actionsOf(recording.view)).toContain('btnCancelTimer');
        const timer = await mountItem('series-timer');
        expect(actionsOf(timer.view)).toContain('btnCancelSeriesTimer');
        expect(reads('getLiveTvTimers')).toBe(1);

        const otherRecording = await mountItem('recording-no-livetv');
        expect(actionsOf(otherRecording.view)).not.toContain('btnCancelTimer');
        const otherTimer = await mountItem('series-timer-no-livetv');
        expect(actionsOf(otherTimer.view)).not.toContain(
            'btnCancelSeriesTimer'
        );
        expect(reads('getLiveTvTimers')).toBe(0);
    });

    it.each([true, false])(
        'offers to delete the item when the server says CanDelete: %s',
        async (CanDelete) => {
            const { view } = await mountItem('movie', { item: { CanDelete } });
            await click(actionButton(view, 'btnMoreCommands'));
            expect(lastCall('itemContextMenu.show')?.[0]).toMatchObject({
                deleteItem: CanDelete
            });
        }
    );
});

describe('playing', () => {
    it('plays the version chosen since the page was shown', async () => {
        const { view } = await mountItem('movie');
        const before = calls.length;
        await choose(view, 'selectSource', 'movie-1-alt');
        expect(requestsOf(calls.slice(before))).toEqual([]);

        await click(actionButton(view, 'btnPlay'));
        expect(lastCall('playbackManager.play')?.[0]).toMatchObject({
            items: [{ Id: 'movie-1' }],
            mediaSourceId: 'movie-1-alt'
        });
        await click(actionButton(view, 'btnMoreCommands'));
        expect(lastCall('itemContextMenu.show')?.[0]).toMatchObject({
            item: { Id: 'movie-1' }
        });
    });

    it('plays the tracks chosen since the page was shown', async () => {
        const { view } = await mountItem('movie');
        const before = calls.length;
        await choose(view, 'selectAudio', '2');
        await choose(view, 'selectSubtitles', '-1');
        expect(requestsOf(calls.slice(before))).toEqual([]);

        await click(actionButton(view, 'btnPlay'));
        expect(lastCall('playbackManager.play')?.[0]).toMatchObject({
            mediaSourceId: 'movie-1',
            audioStreamIndex: '2',
            subtitleStreamIndex: '-1'
        });
    });

    it('plays the channel of a programme, while the programme airs', async () => {
        const { view } = await mountItem('program', {
            item: {
                StartDate: new Date(Date.now() - 60_000).toISOString(),
                EndDate: new Date(Date.now() + 60_000).toISOString()
            }
        });
        await click(actionButton(view, 'btnPlay'));
        expect(lastCall('getLiveTvChannel')).toEqual(['channel-1', 'user-1']);
        expect(lastCall('playbackManager.play')).toEqual([
            { items: [expect.objectContaining({ Id: 'channel-1' })] }
        ]);
    });

    it('names the episode and the position where a series continues', async () => {
        const { view } = await mountItem('series', {
            lists: {
                getNextUpEpisodes: [
                    {
                        Id: 'episode-1',
                        Type: 'Episode',
                        ParentIndexNumber: 2,
                        IndexNumber: 7,
                        UserData: { PlaybackPositionTicks: 1_394 * 10_000_000 }
                    }
                ]
            }
        });
        expect(actionButton(view, 'btnPlay').getAttribute('aria-label')).toBe(
            'ResumeEpisode S02E07 · 23:14'
        );
    });
});

it('splits no version when the administrator does not confirm', async () => {
    const { view } = await mountItem('movie-grouped-admin');
    const before = calls.length;
    confirm.mockRejectedValueOnce(undefined);
    await click(actionButton(view, 'btnSplitVersions'));
    expect(requestsOf(calls.slice(before))).toEqual([]);
});

describe('failures', () => {
    it('shows an error in place of the page when the item cannot be read', async () => {
        const { view } = await mountItem('movie', {
            answers: { getItem: () => Promise.reject(new Error('no answer')) }
        });
        expect(errorOf(view)?.textContent).toContain(
            'MessageUnableToConnectToServer'
        );
        expect(sectionsOf(view)).toEqual([]);
    });

    it('shows an error for an address that names no item', async () => {
        const { view } = await mountItem('movie', { params: { other: 'x' } });
        expect(errorOf(view)).not.toBeNull();
        expect(view.querySelector('[data-rf-slot="state-loading"]')).toBeNull();
    });

    // The server answers 404 for a hidden item as for a missing one: the page must not tell them
    // apart, and must give way when access is withdrawn while it is open.
    it('says that the item is unavailable, with no retry, on a 404', async () => {
        let answer: () => Promise<unknown> = () =>
            Promise.resolve({ Id: 'movie-1', Type: 'Movie', Name: 'A Movie' });
        const { view, queryClient } = await mountItem('movie', {
            answers: { getItem: () => answer() }
        });
        expect(sectionsOf(view)).not.toEqual([]);

        answer = () => Promise.reject(new Response(null, { status: 404 }));
        await act(() => queryClient.refetchQueries());
        await settle();

        const error = errorOf(view);
        expect(error?.textContent).toContain('MessageItemUnavailable');
        expect(error?.querySelector('button')).toBeNull();
        expect(sectionsOf(view)).toEqual([]);
    });

    it('leaves out a section that cannot be read, and keeps the others', async () => {
        const { view } = await mountItem('movie', {
            answers: {
                getSpecialFeatures: () => Promise.reject(new Error('no answer'))
            }
        });
        expect(sectionsOf(view)).not.toContain('specialsCollapsible');
        expect(sectionsOf(view)).toContain('similarCollapsible');
    });
});

describe('user data that changes elsewhere', () => {
    async function listening() {
        const listener: {
            tell?: (message: unknown) => void;
            stopped?: boolean;
        } = {};
        await mountItem('photo', {
            answers: {
                subscribe: (
                    _messages: string[],
                    tell: (message: unknown) => void
                ) => {
                    listener.tell = tell;
                    return () => {
                        listener.stopped = true;
                    };
                }
            }
        });
        return listener;
    }

    const changed = (UserId: string, Key: string) => ({
        Data: { UserId, UserDataList: [{ Key }] }
    });

    it.each([
        ['this item and this user', changed('user-1', 'photo-1'), 2],
        ['another item', changed('user-1', 'photo-2'), 1],
        ['another user', changed('user-2', 'photo-1'), 1]
    ])(
        'reads the item again only for %s',
        async (_about, message, expected) => {
            const listener = await listening();
            await act(async () => listener.tell?.(message));
            await settle(4);
            expect(reads('getItem')).toBe(expected);
        }
    );

    it('stops listening when the page goes', async () => {
        const listener = await listening();
        expect(listener.stopped).toBeUndefined();
        unmountPage();
        expect(listener.stopped).toBe(true);
    });
});
