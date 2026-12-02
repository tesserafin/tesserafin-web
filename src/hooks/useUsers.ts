import { loadUserApi } from 'lib/tesserafin-sdk/httpApis';
import type { AxiosRequestConfig } from 'axios';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';
import type { UserApiGetUsersRequest } from 'lib/tesserafin-sdk/generated/api/user-api';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models/user-dto';
import { useQuery } from '@tanstack/react-query';

import { useApi } from './useApi';

export type UsersRecords = Record<string, UserDto>;

interface UseUsersOptions {
    /** Force the query to refresh instead of using the cache. */
    forceRefresh?: boolean;
}

export const QUERY_KEY = 'Users';

const fetchUsers = async (
    api: TesserafinApi,
    requestParams?: UserApiGetUsersRequest,
    options?: AxiosRequestConfig
) => {
    const userApi = await loadUserApi(api);
    const response = await userApi.getUsers(requestParams, {
        signal: options?.signal
    });

    return response.data;
};

export const useUsers = (
    requestParams?: UserApiGetUsersRequest,
    options?: UseUsersOptions
) => {
    const { reefinApi: api } = useApi();
    return useQuery({
        queryKey: [QUERY_KEY],
        queryFn: ({ signal }) => fetchUsers(api!, requestParams, { signal }),
        enabled: !!api,
        staleTime: options?.forceRefresh ? 0 : undefined
    });
};

export const useUsersDetails = () => {
    const { data: users, ...rest } = useUsers();
    const usersById: UsersRecords = {};
    const names: string[] = [];

    if (users) {
        users.forEach((user) => {
            const userId = user.Id;
            if (userId) usersById[userId] = user;
            if (user.Name) names.push(user.Name);
        });
    }

    return {
        users,
        usersById,
        names,
        ...rest
    };
};
