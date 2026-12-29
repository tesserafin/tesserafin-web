import { useLocalStorage } from 'usehooks-ts';

/** Whether this browser shows the settings that the server chooses well by itself. */
export const useExpertMode = () =>
    useLocalStorage('dashboard-expert-mode', false);
