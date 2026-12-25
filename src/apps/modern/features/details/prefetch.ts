import { queryClient } from 'utils/query/queryClient';

import { itemDetailsPrimary } from './api/useItemDetails';
// The page itself, so that its code is there too.
import './components/ItemDetailsPage';
import { posterUrl } from './utils/images';
import { parseDetailsRouteParams } from './utils/routeParams';

/** Asks for an item, and for its poster, before its page opens. */
export async function prefetchItemDetails(
    searchParams: URLSearchParams
): Promise<void> {
    const params = parseDetailsRouteParams(searchParams);
    if (params.kind === null) return;
    const options = itemDetailsPrimary(params);
    await queryClient.prefetchQuery(options);
    const details = queryClient.getQueryData(options.queryKey);
    const url = details && posterUrl(details.item);
    if (url) await Object.assign(new Image(), { src: url }).decode();
}
