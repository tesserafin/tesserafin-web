import { useLocalStorage } from 'usehooks-ts';

/** Whether this browser shows the settings that few people need. */
export const useExpertMode = () => useLocalStorage('expertMode', false);
