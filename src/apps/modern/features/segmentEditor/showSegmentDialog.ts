import { ServerConnections } from 'lib/serverConnections';
import { MediaSegmentApi } from 'lib/tesserafin-sdk/generated/api/media-segment-api';
import { renderComponent } from 'utils/reactUtils';

import { EDITABLE_TYPES, SegmentDialog } from './SegmentDialog';

/** Opens the dialog over the page. Gives whether something changed. */
export async function showSegmentDialog(
    itemId: string,
    serverId: string
): Promise<boolean> {
    const server = ServerConnections.getTesserafinApi(serverId);
    if (!server) throw new Error(`No connection to the server ${serverId}`);

    const api = new MediaSegmentApi(
        server.configuration,
        undefined,
        server.axiosInstance
    );
    const { data } = await api.getItemSegments({
        itemId,
        includeSegmentTypes: [...EDITABLE_TYPES]
    });

    return new Promise((resolve) => {
        const host = document.body.appendChild(document.createElement('div'));
        const unmount = renderComponent(
            SegmentDialog,
            {
                api,
                itemId,
                segments: data.Items ?? [],
                onClose: (changed: boolean) => {
                    unmount();
                    host.remove();
                    resolve(changed);
                }
            },
            host
        );
    });
}
