import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import React, { type FC } from 'react';
import { Icon, type IconName } from 'ui/components/Icon/Icon';
import { getItemTypeIcon, getLibraryIcon } from 'utils/image';
import DefaultName from './DefaultName';
import type { ItemDto } from 'types/base/models/item-dto';

interface DefaultIconTextProps {
    item: ItemDto;
    defaultCardImageIcon?: string;
}

const DefaultIconText: FC<DefaultIconTextProps> = ({
    item,
    defaultCardImageIcon
}) => {
    let icon;

    if (item.Type === BaseItemKind.CollectionFolder || item.CollectionType) {
        icon = getLibraryIcon(item.CollectionType);
    }

    if (!icon) {
        icon = getItemTypeIcon(item.Type, defaultCardImageIcon);
    }

    if (icon) {
        return (
            <Icon
                className='cardImageIcon'
                name={icon as IconName}
                style={{ color: 'inherit', fontSize: '5em' }}
            />
        );
    }

    return <DefaultName item={item} />;
};

export default DefaultIconText;
