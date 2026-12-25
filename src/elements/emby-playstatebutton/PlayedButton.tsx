import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useCallback } from 'react';
import IconButton from '@mui/material/IconButton';
import CheckIcon from '@mui/icons-material/Check';

import { ItemAction } from 'constants/itemAction';
import globalize from 'lib/globalize';
import { useTogglePlayedMutation } from 'hooks/useFetchItems';
import { useOptimisticToggle } from 'hooks/useOptimisticToggle';

interface PlayedButtonProps {
    className?: string;
    isPlayed: boolean | undefined;
    itemId: string | null | undefined;
    itemType: string | null | undefined;
    queryKey?: QueryKey;
}

const PlayedButton: FC<PlayedButtonProps> = ({
    className,
    isPlayed = false,
    itemId,
    itemType,
    queryKey
}) => {
    const queryClient = useQueryClient();
    const { mutateAsync: togglePlayed } = useTogglePlayedMutation();

    const save = useCallback(
        async (current: boolean) => {
            if (!itemId) throw new Error('Item has no Id');
            await togglePlayed({ itemId, isPlayed: current });
            await queryClient.invalidateQueries({ queryKey });
        },
        [itemId, queryClient, queryKey, togglePlayed]
    );
    const [shown, toggle] = useOptimisticToggle(isPlayed, save);

    const playedName =
        itemType === BaseItemKind.AudioBook ? 'Played' : 'Watched';

    return (
        <IconButton
            data-action={ItemAction.None}
            title={globalize.translate(shown ? playedName : 'MarkPlayed')}
            className={className}
            size='small'
            aria-pressed={shown}
            onClick={toggle}
        >
            <CheckIcon color={shown ? 'error' : undefined} />
        </IconButton>
    );
};

export default PlayedButton;
