import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

import { ContentPackGrouping } from 'lib/tesserafin-sdk/generated/models/content-pack-grouping';
import * as userSettings from 'scripts/settings/userSettings';

import type { ContentPackDto } from '../adapters/contentPacksApi';
import { type PackView, packMediaOf } from '../constants/packMedia';

const NO_VIEWS: readonly PackView[] = [];

/**
 * The order a pack is read in: the one in the address, or the last one the user chose for this pack,
 * on any device. An opened genre belongs to the order by genre.
 */
export const usePackView = (
    packId: string | undefined,
    pack: ContentPackDto | undefined
) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const key = `pack-view-${packId}`;
    const genreId = searchParams.get('genre') ?? undefined;
    const wanted = searchParams.get('view') ?? userSettings.get(key);

    const views = packMediaOf(pack).views ?? NO_VIEWS;
    const index = Math.max(
        0,
        views.findIndex(({ id, by }) =>
            genreId ? by === ContentPackGrouping.Genre : id === wanted
        )
    );

    const choose = useCallback(
        (id: string) => {
            userSettings.set(key, id);
            setSearchParams({ view: id });
        },
        [key, setSearchParams]
    );

    return {
        views,
        index,
        genreId,
        by: genreId ? undefined : views[index]?.by,
        /** Whether an order was asked for that only the media of the pack can tell the meaning of. */
        needsPack: !genreId && !!wanted,
        choose
    };
};
