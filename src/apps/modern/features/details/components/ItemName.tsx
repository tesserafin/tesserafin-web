import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import itemHelper from 'components/itemHelper';
import { appRouter } from 'components/router/appRouter';
import { Title } from 'ui/components/Title/Title';

import type { DetailItem } from '../adapters/itemDetailsApi';

interface ParentLink {
    id: string;
    name: string;
    type: 'Series' | 'Season' | 'MusicAlbum' | 'MusicArtist';
}

/** What the item is a part of: an episode of its series and season, a track of its album. */
function parentLinks(item: DetailItem): ParentLink[] {
    const links: ParentLink[] = [];

    if (
        (item.Type === 'Episode' || item.Type === 'Season') &&
        item.SeriesName &&
        item.SeriesId
    ) {
        links.push({
            id: item.SeriesId as string,
            name: item.SeriesName as string,
            type: 'Series'
        });
    }

    if (
        item.Type === 'Episode' &&
        item.ParentIndexNumber != null &&
        item.SeasonId
    ) {
        links.push({
            id: item.SeasonId as string,
            name: (item.SeasonName as string) ?? '',
            type: 'Season'
        });
    } else if (
        (item.Type === 'MusicVideo' || item.Type === 'Audio') &&
        item.Album &&
        item.AlbumId
    ) {
        links.push({
            id: item.AlbumId as string,
            name: item.Album as string,
            type: 'MusicAlbum'
        });
    }

    return links;
}

function artistLinks(item: DetailItem): ParentLink[] {
    const artists = (item.AlbumArtists ??
        (item.Type === 'MusicVideo' ? item.ArtistItems : undefined) ??
        []) as { Id?: string; Name?: string }[];

    return artists.slice(0, 10).map((artist) => ({
        id: artist.Id ?? '',
        name: artist.Name ?? '',
        type: 'MusicArtist'
    }));
}

interface ItemNameProps {
    item: DetailItem;
}

/** The name of the item, the only `h1` of the page, under its artists or what it is a part of. */
const ItemName: FC<ItemNameProps> = ({ item }) => {
    const artists = artistLinks(item);
    const links = artists.length ? artists : parentLinks(item);
    const separator = artists.length ? ' / ' : ' - ';

    return (
        <>
            {links.length ? (
                <p>
                    {links.map(({ id, name, type }, index) => (
                        <React.Fragment key={id}>
                            {index > 0 ? separator : null}
                            <Link
                                // `getRouteUrl` answers an address for an `href`, a router link
                                // wants the path in it.
                                to={appRouter
                                    .getRouteUrl(
                                        {
                                            Id: id,
                                            Type: type,
                                            ServerId: item.ServerId
                                        },
                                        {
                                            itemType: type,
                                            serverId: item.ServerId
                                        }
                                    )
                                    .substring(1)}
                                // The colour of links is not readable enough on the artwork.
                                style={{ color: 'inherit' }}
                            >
                                {name}
                            </Link>
                        </React.Fragment>
                    ))}
                </p>
            ) : null}
            <Title kind='page'>
                <bdi>
                    {itemHelper.getDisplayName(item, {
                        includeParentInfo: false
                    })}
                </bdi>
            </Title>
            {item.OriginalTitle && item.OriginalTitle !== item.Name ? (
                <p data-detail-original-title>{item.OriginalTitle as string}</p>
            ) : null}
        </>
    );
};

export default ItemName;
