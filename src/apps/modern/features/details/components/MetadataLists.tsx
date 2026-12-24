import React, { type FC } from 'react';
import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import { PersonKind } from 'lib/tesserafin-sdk/generated/models/person-kind';

import {
    getMetadataItems,
    getMetadataLabel,
    getMetadataLink
} from 'components/itemDetails/ItemDetailsMetadataList';
import LinkButton from 'elements/emby-button/LinkButton';
import type { ItemDetailsRecipe } from 'themes/platform/contract';

import type { DetailItem } from '../adapters/itemDetailsApi';
import { inferContext } from '../utils/itemPredicates';

/** The metadata lists, in the order they are shown. */
const METADATA_TYPES = [
    PersonKind.Author,
    PersonKind.Creator,
    PersonKind.Director,
    PersonKind.Writer,
    BaseItemKind.Studio,
    BaseItemKind.Genre
];

/**
 * Who made the item, its studios and its genres, as one definition list.
 *
 * The theme's `facts` lays it out: `table` gives each list a row with its label, `inline` runs the
 * values together under the title. The lists, their order and their links are the same in both.
 */
const MetadataLists: FC<{
    item: DetailItem;
    layout: ItemDetailsRecipe['facts'];
}> = ({ item, layout }) => {
    const context = inferContext(item) ?? '';
    const groups = METADATA_TYPES.map((type) => ({
        type,
        entries: getMetadataItems(type, item as never) ?? []
    })).filter((group) => group.entries.length > 0);

    return (
        <dl className='rf-item-details__facts' data-rf-facts={layout}>
            {groups.map(({ type, entries }) => (
                <div key={type} className='rf-item-details__fact'>
                    <dt>{getMetadataLabel(type, entries.length)}</dt>
                    <dd>
                        {entries.map((entry, index) => (
                            <React.Fragment key={entry.Id ?? entry.Name}>
                                {index > 0 ? ', ' : ''}
                                <LinkButton
                                    href={getMetadataLink(
                                        type,
                                        item as never,
                                        context,
                                        entry
                                    )}
                                    className='button-link rf-item-details__fact-link'
                                >
                                    {entry.Name}
                                </LinkButton>
                            </React.Fragment>
                        ))}
                    </dd>
                </div>
            ))}
        </dl>
    );
};

export default MetadataLists;
