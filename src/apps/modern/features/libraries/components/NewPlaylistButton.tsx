import React, { FC, useCallback } from 'react';
import Button from 'ui/components/Button/Button';
import type { QueryKey } from '@tanstack/react-query';

import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';
import { Icon } from 'ui/components/Icon/Icon';

interface NewPlaylistButtonProps {
    isTextVisible: boolean;
    queryKey: QueryKey;
}

const NewPlaylistButton: FC<NewPlaylistButtonProps> = ({
    isTextVisible,
    queryKey
}) => {
    const showPlaylistEditor = useCallback(() => {
        import('components/playlisteditor/playlisteditor')
            .then(async ({ default: PlaylistEditor }) => {
                const serverId = window.ApiClient.serverId();
                const playlistEditor = new PlaylistEditor();
                try {
                    await playlistEditor.show({
                        items: [],
                        serverId
                    });
                    void queryClient.invalidateQueries({ queryKey });
                } catch {
                    // closed playlist editor
                }
            })
            .catch((err) => {
                console.error(
                    '[NewPlaylist] failed to load playlist editor',
                    err
                );
            });
    }, [queryKey]);

    return (
        <Button
            variant='contained'
            startIcon={isTextVisible ? <Icon name='playlist_add' /> : undefined}
            onClick={showPlaylistEditor}
        >
            {isTextVisible ? (
                globalize.translate('NewPlaylist')
            ) : (
                <Icon name='playlist_add' />
            )}
        </Button>
    );
};

export default NewPlaylistButton;
