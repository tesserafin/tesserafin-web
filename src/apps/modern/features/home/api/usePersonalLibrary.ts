import {
    useInfiniteQuery,
    useMutation,
    useQueryClient
} from '@tanstack/react-query';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import { loadUserDataApi } from 'lib/tesserafin-sdk/httpApis';
import globalize from 'lib/globalize';
import {
    BaseItemKind,
    ItemFields,
    ItemFilter,
    ItemSortBy,
    getLibraryApi,
    type UpdateUserItemDataDto
} from 'lib/tesserafin-sdk';

const pageSize = 24;
const watchlistKey = (server: string | undefined, user: string | undefined) =>
    ['Watchlist', server, user] as const;

export function useWatchlist() {
    const { api, user } = useApi();

    return useInfiniteQuery({
        queryKey: watchlistKey(api?.basePath, user?.Id),
        enabled: Boolean(api && user?.Id),
        initialPageParam: 0,
        async queryFn({ pageParam, signal }) {
            const response = await getLibraryApi(api!).getItems(
                {
                    userId: user?.Id,
                    recursive: true,
                    filters: [ItemFilter.IsInWatchlist],
                    includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Series],
                    sortBy: [ItemSortBy.SortName],
                    fields: [
                        ItemFields.ChildCount,
                        ItemFields.RecursiveItemCount
                    ],
                    startIndex: pageParam,
                    limit: pageSize
                },
                { signal }
            );
            return response.data;
        },
        getNextPageParam(last, _pages, offset) {
            const length = last.Items?.length ?? 0;
            const next = offset + length;
            return length && next < (last.TotalRecordCount ?? 0)
                ? next
                : undefined;
        }
    });
}

export function usePersonalLibraryUpdate() {
    const { api, user } = useApi();
    const cache = useQueryClient();

    return useMutation({
        async mutationFn({
            itemId,
            patch
        }: {
            itemId: string;
            patch: UpdateUserItemDataDto;
        }) {
            if (!api || !user?.Id)
                throw new Error('No signed-in library user.');
            const endpoint = await loadUserDataApi(api);
            await endpoint.updateItemUserData({
                itemId,
                userId: user.Id,
                updateUserItemDataDto: patch
            });
        },
        async onSuccess(_result, { patch }) {
            const updates = [
                cache.invalidateQueries({ queryKey: ['itemDetails'] })
            ];
            if (patch.IsInWatchlist !== undefined) {
                updates.push(
                    cache.invalidateQueries({
                        queryKey: watchlistKey(api?.basePath, user?.Id)
                    })
                );
            }
            if (patch.IsResumeDismissed !== undefined) {
                updates.push(
                    cache.invalidateQueries({
                        queryKey: ['Home', user?.Id, 'ResumeItems']
                    })
                );
            }
            await Promise.all(updates);
        },
        onError() {
            toast(globalize.translate('PersonalLibraryUpdateFailed'));
        }
    });
}
