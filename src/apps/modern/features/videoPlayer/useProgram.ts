import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { getItemQuery } from 'hooks/useItem';
import datetime from 'scripts/datetime';
import type { ItemDto } from 'types/base/models/item-dto';

/** The server may be late to say what follows. */
const LEAST_WAIT = 10_000;

const untilEnd = (program: ItemDto | undefined) =>
    program?.EndDate
        ? Math.max(
              LEAST_WAIT,
              datetime.parseISO8601Date(program.EndDate).getTime() - Date.now()
          )
        : false;

/** What is on the air on a channel, asked again when it ends. Nothing for a film. */
export function useProgram(item: ItemDto): ItemDto | null {
    const { api, user } = useApi();
    const isChannel = item.Type === 'TvChannel';
    const { data } = useQuery({
        ...getItemQuery(api, item.Id ?? undefined, user?.Id),
        enabled: isChannel && !!api && !!user,
        staleTime: 0,
        refetchInterval: (query) => untilEnd(query.state.data?.CurrentProgram)
    });
    return isChannel
        ? (data?.CurrentProgram ?? item.CurrentProgram ?? null)
        : null;
}
