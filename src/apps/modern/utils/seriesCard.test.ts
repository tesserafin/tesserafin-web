import { beforeEach, describe, expect, it, vi } from 'vitest';

import { playbackManager } from 'components/playback/playbackmanager';
import { seriesCardProps } from './seriesCard';

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: { play: vi.fn() }
}));
vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...values: unknown[]) =>
            [key, ...values].join(' ')
    }
}));

const lost = {
    Id: 'lost',
    Name: 'Lost',
    ServerId: 'server',
    Type: 'Series',
    SeasonCount: 6,
    RecursiveItemCount: 118,
    UserData: { IsStarted: true }
};

describe('seriesCardProps()', () => {
    beforeEach(() => vi.mocked(playbackManager.play).mockClear());

    it('says how many seasons and episodes there are', () => {
        expect(seriesCardProps(lost).subtitle).toBe(
            'ValueSeasonCount 6 · ValueEpisodeCount 118'
        );
        expect(
            seriesCardProps({ ...lost, SeasonCount: 1, RecursiveItemCount: 1 })
                .subtitle
        ).toBe('ValueOneSeason · ValueOneEpisode');
        expect(seriesCardProps({ ...lost, SeasonCount: 0 }).subtitle).toBe(
            'ValueEpisodeCount 118'
        );
    });

    it('leaves the line of the card alone when nothing was counted', () => {
        expect(
            seriesCardProps({
                ...lost,
                SeasonCount: undefined,
                RecursiveItemCount: undefined
            })
        ).not.toHaveProperty('subtitle');
    });

    it('goes on where the viewer was', async () => {
        const { imageAction } = seriesCardProps(lost);
        expect(imageAction?.label).toBe('ResumeEpisode Lost');
        imageAction?.onClick({} as never);
        await vi.waitFor(() =>
            expect(playbackManager.play).toHaveBeenCalledWith({
                ids: ['lost'],
                serverId: 'server'
            })
        );
    });

    it('opens its page as long as nothing of it was played', () => {
        expect(
            seriesCardProps({ ...lost, UserData: { IsStarted: false } })
        ).not.toHaveProperty('imageAction');
    });

    it('is only about series', () => {
        expect(seriesCardProps({ ...lost, Type: 'Movie' })).toEqual({});
    });
});
