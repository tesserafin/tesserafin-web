import { getSystemApi } from 'lib/tesserafin-sdk';
import { useQuery } from '@tanstack/react-query';
import { useApi } from 'hooks/useApi';

export const QUERY_KEY = 'ServerUpdate';

/** Whether a newer version of the server is published. The server asks GitHub once a day at most. */
const useServerUpdate = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: [QUERY_KEY],
        queryFn: async ({ signal }) =>
            (await getSystemApi(api!).getUpdate({ signal })).data,
        enabled: !!api
    });
};

export default useServerUpdate;
