import React, {
    type ComponentPropsWithRef,
    type FC,
    type ReactNode
} from 'react';

import './ActionTile.scss';

export interface ActionTileProps extends ComponentPropsWithRef<'button'> {
    icon: ReactNode;
    /** Its name, written under the picture: a word or two. */
    label: string;
}

/** One of a row of actions: a picture over its name, `data-rf-slot="action-tile"`. */
export const ActionTile: FC<ActionTileProps> = ({ icon, label, ...rest }) => (
    <button type='button' data-rf-slot='action-tile' {...rest}>
        <span data-rf-slot='icon-button' data-rf-button='second'>
            {icon}
        </span>
        {label}
    </button>
);

export default ActionTile;
