import globalize from 'lib/globalize';

/**
 * The first-run suggestion list from `docs/content-pack-contract.md` §3.7 (#139 gate 3).
 *
 * This is **data**, not a domain enumeration. Nothing in the product may branch on a member of this
 * array: a pack the household typed itself has to behave identically to one that started here, and
 * the moment a code path asks "is this pack called Anime?" the suggestion list has quietly become a
 * taxonomy the server never agreed to. The wizard reads these names to pre-fill editable text
 * fields and then forgets where they came from — every pack, suggested or invented, is created
 * through the same `POST /ContentPacks` call with nothing but a name.
 *
 * Consequently there is no `SuggestedPack` type, no id and no icon, and the keys of the texts stay
 * here: a plain `string[]` cannot accidentally acquire behaviour. Reordering it, shortening it or
 * shipping it empty are all valid product decisions that require no code change anywhere else.
 */
export const suggestedContentPackNames = (): string[] =>
    [
        'SuggestedPackMoviesAndSeries',
        'SuggestedPackMusic',
        'SuggestedPackPhotos',
        'SuggestedPackSport',
        'SuggestedPackConcerts',
        'SuggestedPackTheatre',
        'SuggestedPackPodcasts',
        'SuggestedPackAudiobooks',
        'SuggestedPackAnime'
    ].map((key) => globalize.translate(key));
