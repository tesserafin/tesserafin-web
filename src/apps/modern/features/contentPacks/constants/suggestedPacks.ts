import globalize from 'lib/globalize';
import { ContentPackMedia } from 'lib/tesserafin-sdk/generated/models/content-pack-media';

export interface SuggestedPack {
    name: string;
    media: ContentPackMedia;
}

/**
 * What the first run suggests, from `docs/content-pack-contract.md` §3.7. Only the first run reads it:
 * a pack that started here is a pack like any other afterwards. One that is for a media fills itself.
 */
export const suggestedContentPacks = (): SuggestedPack[] =>
    (
        [
            ['Movies', ContentPackMedia.Movies],
            ['Series', ContentPackMedia.Series],
            ['TabMusic', ContentPackMedia.Music],
            ['Photos', ContentPackMedia.Photos],
            ['Books', ContentPackMedia.Books],
            ['SuggestedPackSport', ContentPackMedia.Any],
            ['SuggestedPackConcerts', ContentPackMedia.Any],
            ['SuggestedPackTheatre', ContentPackMedia.Any],
            ['SuggestedPackPodcasts', ContentPackMedia.Any],
            ['SuggestedPackAudiobooks', ContentPackMedia.Any],
            ['SuggestedPackAnime', ContentPackMedia.Any]
        ] as const
    ).map(([key, media]) => ({ name: globalize.translate(key), media }));
