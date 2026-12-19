export const QUERY_KEY = 'JellyfinImport';

export const sessionsKey = () => [QUERY_KEY, 'sessions'] as const;
export const sessionKey = (sessionId: string) =>
    [QUERY_KEY, 'session', sessionId] as const;
export const planKey = (sessionId: string) =>
    [QUERY_KEY, 'plan', sessionId] as const;
export const recordsKey = (sessionId: string) =>
    [QUERY_KEY, 'records', sessionId] as const;
export const reportKey = (sessionId: string) =>
    [QUERY_KEY, 'report', sessionId] as const;
