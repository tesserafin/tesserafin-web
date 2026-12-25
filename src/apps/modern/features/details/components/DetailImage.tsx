import React, { type FC } from 'react';

import { Ambient } from 'ui';

import type { DetailItem } from '../adapters/itemDetailsApi';
import { backdropUrl, logoUrl, posterUrl } from '../utils/images';
import { artworkShape, hasBackdrop } from '../utils/itemPredicates';
import type { HeroLayout } from '../utils/itemDetailsRecipe';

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

            <div
                className='rf-item-details__poster'
                data-detail-image='poster'
                data-rf-aspect={artworkShape(item)}
            >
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
