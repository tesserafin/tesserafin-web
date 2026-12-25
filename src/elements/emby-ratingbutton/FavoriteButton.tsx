import React, { type FC, useCallback } from 'react';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import IconButton from '@mui/material/IconButton';
import Favorite from '@mui/icons-material/Favorite';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';

import { ItemAction } from 'constants/itemAction';
import { useToggleFavoriteMutation } from 'hooks/useFetchItems';
import { useOptimisticToggle } from 'hooks/useOptimisticToggle';
import globalize from 'lib/globalize';
import { ActionTile } from 'ui';

interface FavoriteButtonProps {
    className?: string;
    isFavorite: boolean | undefined;
    itemId: string | null | undefined;
    queryKey?: QueryKey;
    /** Its name is written under it, as for the actions around it. */
    isTile?: boolean;
}

const FavoriteButton: FC<FavoriteButtonProps> = ({
    className,
    isFavorite = false,
    itemId,
    queryKey,
    isTile
}) => {
    const queryClient = useQueryClient();
    const { mutateAsync: toggleFavorite } = useToggleFavoriteMutation();

    const save = useCallback(
        async (current: boolean) => {
            if (!itemId) throw new Error('Item has no Id');
            await toggleFavorite({ itemId, isFavorite: current });
            await queryClient.invalidateQueries({ queryKey });
        },
        [itemId, queryClient, queryKey, toggleFavorite]
    );
    const [shown, toggle] = useOptimisticToggle(isFavorite, save);

    if (isTile) {
        return (
            <ActionTile
                icon={shown ? <Favorite /> : <FavoriteBorder />}
                label={globalize.translate('Favorite')}
                aria-pressed={shown}
                onClick={toggle}
            />
        );
    }

    return (
        <IconButton
            data-action={ItemAction.None}
            className={className}
            title={
                shown
                    ? globalize.translate('Favorite')
                    : globalize.translate('AddToFavorites')
            }
            size='small'
            aria-pressed={shown}
            onClick={toggle}
        >
            {shown ? <Favorite color='error' /> : <FavoriteBorder />}
        </IconButton>
    );
};

export default FavoriteButton;
