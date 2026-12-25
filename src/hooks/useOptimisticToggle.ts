import { startTransition, useCallback, useOptimistic } from 'react';

/**
 * A switch the server keeps: it turns as one presses it. `save` ends once `value` is up to date;
 * when it fails, the switch turns back, and saying why is up to `save`.
 */
export function useOptimisticToggle(
    value: boolean,
    save: (current: boolean) => Promise<unknown>
): [boolean, () => void] {
    const [shown, show] = useOptimistic(value);

    const toggle = useCallback(() => {
        startTransition(async () => {
            show(!shown);
            try {
                await save(shown);
            } catch (error) {
                console.error('[useOptimisticToggle] not saved', error);
            }
        });
    }, [save, show, shown]);

    return [shown, toggle];
}
