import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import type { MediaCardProps } from 'ui';

interface SeriesItem {
    Id?: string | null;
    Name?: string | null;
    ServerId?: string | null;
    Type?: string | null;
    SeasonCount?: number | null;
    RecursiveItemCount?: number | null;
    UserData?: { IsStarted?: boolean | null } | null;
}

const count = (
    value: number | null | undefined,
    one: string,
    several: string
) => {
    if (!value) return undefined;
    return value === 1
        ? globalize.translate(one)
        : globalize.translate(several, value);
};

const resume = async (id: string, serverId: string | null | undefined) => {
    try {
        const { playbackManager } = await import(
            'components/playback/playbackmanager'
        );
        await playbackManager.play({ ids: [id], serverId });
    } catch (error) {
        console.error('[seriesCard] failed to go on with a series', error);
        toast(globalize.translate('ErrorDefault'));
    }
};

/**
 * What the card of a series has of its own: how much there is to watch, and, once the viewer has begun
 * it, a picture that goes on where they were. Its name opens its page.
 */
export const seriesCardProps = (
    item: SeriesItem
): Pick<MediaCardProps, 'subtitle' | 'imageAction'> => {
    if (item.Type !== 'Series') return {};
    const { Id, ServerId } = item;
    const subtitle = [
        count(item.SeasonCount, 'ValueOneSeason', 'ValueSeasonCount'),
        count(item.RecursiveItemCount, 'ValueOneEpisode', 'ValueEpisodeCount')
    ]
        .filter(Boolean)
        .join(' · ');

    return {
        ...(subtitle && { subtitle }),
        ...(Id &&
            item.UserData?.IsStarted && {
                imageAction: {
                    label: globalize.translate(
                        'ResumeEpisode',
                        item.Name ?? ''
                    ),
                    onClick: () => void resume(Id, ServerId)
                }
            })
    };
};
