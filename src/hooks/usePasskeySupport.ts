import { useQuery } from '@tanstack/react-query';

import { type PasskeySupport, passkeySupport } from 'lib/passkeys/webauthn';
import { loadSystemApi } from 'lib/tesserafin-sdk/httpApis';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';

export const PUBLIC_SYSTEM_INFO_KEY = ['System', 'Info', 'Public'] as const;

/** Whether passkey controls can work against this server on this page (RFC-0012 §5.1). */
export function usePasskeySupport(
    api: TesserafinApi | undefined
): PasskeySupport | undefined {
    const { data } = useQuery({
        queryKey: [...PUBLIC_SYSTEM_INFO_KEY, api?.basePath],
        queryFn: async ({ signal }) => {
            const systemApi = await loadSystemApi(api!);
            return (await systemApi.getPublicSystemInfo({ signal })).data;
        },
        enabled: !!api,
        staleTime: 60_000
    });
    return data ? passkeySupport(data) : undefined;
}
