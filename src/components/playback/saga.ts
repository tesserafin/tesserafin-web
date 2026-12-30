import { ServerConnections } from 'lib/serverConnections';
import { loadMovieApi } from 'lib/tesserafin-sdk/httpApis';
import type { ItemFields } from 'lib/tesserafin-sdk/generated/models/item-fields';
import type { SagaDto } from 'lib/tesserafin-sdk/generated/models/saga-dto';

/** The saga of a film, with its films in order, or null when it has none. */
export async function fetchSaga(
    film: { Id?: string; ServerId?: string | null },
    fields: ItemFields[]
): Promise<SagaDto | null> {
    const api = ServerConnections.getTesserafinApi(film.ServerId ?? undefined);
    if (!api || !film.Id) return null;

    const client = await loadMovieApi(api);
    const { data } = await client.getSaga({ itemId: film.Id, fields });
    // "None" is an answer without a body.
    return data || null;
}
