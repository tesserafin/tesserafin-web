import React, { type FC } from 'react';

import { Ambient } from 'ui';

import { scaledImageUrl, type DetailItem } from '../adapters/itemDetailsApi';
import { hasBackdrop } from '../utils/itemPredicates';
import type { HeroLayout } from '../utils/itemDetailsRecipe';

const tagsOf = (item: DetailItem) =>
    (item.ImageTags ?? {}) as Record<string, string | undefined>;

/** The item's own logo, else its parent's. */
function logoUrl(item: DetailItem): string | null {
    const tags = tagsOf(item);
    if (tags.Logo) {
        return scaledImageUrl(item, { type: 'Logo', tag: tags.Logo });
    }
    if (item.ParentLogoImageTag && item.ParentLogoItemId) {
        return scaledImageUrl(
            { ...item, Id: item.ParentLogoItemId as string },
            { type: 'Logo', tag: item.ParentLogoImageTag as string }
        );
    }
    return null;
}

function posterUrl(item: DetailItem): string | null {
    const tags = tagsOf(item);
    if (!tags.Primary) return null;
    return scaledImageUrl(item, {
        type: 'Primary',
        tag: tags.Primary,
        maxWidth: 500
    });
}

function backdropUrl(item: DetailItem): string | null {
    const backdrops = (item.BackdropImageTags ?? []) as string[];
    if (!backdrops.length) return null;
    return scaledImageUrl(item, {
        type: 'Backdrop',
        tag: backdrops[0],
        maxWidth: 1920
    });
}

/**
 * The artwork of the item: backdrop, logo and poster.
 *
 * The poster is always there, with a placeholder when the item has no image, so that the layout is
 * the same for every item. The theme's `hero` decides which of the others are drawn. It never
 * decides which image addresses are built.
 */
const DetailImage: FC<{
    item: DetailItem;
    hero: HeroLayout;
    /** The recipe's `backdrop: 'ambient'`: the poster also stands, blurred, behind the page. */
    ambient?: boolean;
}> = ({ item, hero, ambient }) => {
    const backdrop = hasBackdrop(item) ? backdropUrl(item) : null;
    const logo = logoUrl(item);
    const poster = posterUrl(item);

    return (
        <>
            {hero.backdrop ? (
                <div
                    className='rf-item-details__backdrop'
                    data-detail-backdrop
                    aria-hidden='true'
                    style={
                        backdrop
                            ? { backgroundImage: `url("${backdrop}")` }
                            : undefined
                    }
                />
            ) : null}

            {/* The poster's own address, so that the layer adds no request. */}
            {poster && ambient ? <Ambient src={poster} /> : null}

            <div className='rf-item-details__poster' data-detail-image='poster'>
                {poster ? (
                    <img
                        className='rf-item-details__poster-image'
                        src={poster}
                        alt=''
                    />
                ) : (
                    // The initial, not an empty slab: a 24rem blank beside the title read as a
                    // broken image. Hidden from assistive tech — the title names the item.
                    <span
                        className='rf-item-details__poster-placeholder'
                        aria-hidden='true'
                    >
                        {/* A code point, not a UTF-16 unit: an emoji's half is not a letter. */}
                        {Array.from(item.Name ?? '')[0]}
                    </span>
                )}
            </div>

            {logo && hero.logo ? (
                <img
                    className='rf-item-details__logo'
                    data-detail-image='logo'
                    src={logo}
                    alt=''
                />
            ) : null}
        </>
    );
};

export default DetailImage;
