/**
 * The parameters of a `/details` address.
 *
 * The first of {@link DETAILS_LOOKUP_ORDER} that is present names the item. An address without any
 * of them is a value here, not an exception, so that the page can say that it is wrong.
 */

export const DETAILS_LOOKUP_ORDER = [
    'id',
    'seriesTimerId',
    'genre',
    'musicgenre',
    'musicartist'
] as const;

export type DetailsLookupKind = (typeof DETAILS_LOOKUP_ORDER)[number];

export interface DetailsRouteParams {
    /** Which parameter selected the primary read, or `null` when none matched. */
    kind: DetailsLookupKind | null;
    /** The value of that parameter. Empty when `kind` is `null`. */
    value: string;
    /** Selects the server. Never the item. */
    serverId?: string;
    /** Forwarded to link building only. Never changes which requests are issued. */
    context?: string;
}

type ParamSource = Pick<URLSearchParams, 'get'>;

/** Reads the parameters of the address. */
export function parseDetailsRouteParams(
    search: ParamSource
): DetailsRouteParams {
    const serverId = search.get('serverId') ?? undefined;
    const context = search.get('context') ?? undefined;

    for (const kind of DETAILS_LOOKUP_ORDER) {
        const value = search.get(kind);
        if (value) {
            return { kind, value, serverId, context };
        }
    }

    return { kind: null, value: '', serverId, context };
}

/** What tells one item page from another in the query cache. */
export function detailsQueryKey(params: DetailsRouteParams) {
    return [
        'itemDetails',
        params.serverId ?? 'current',
        params.kind ?? 'invalid',
        params.value
    ] as const;
}
