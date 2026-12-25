import { useCallback, useOptimistic, useState, useTransition } from 'react';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import type { UserSettings } from 'scripts/settings/userSettings';
import { APPLIED_DRAFT } from 'themes/chosenTheme';

const read = (settings: UserSettings) => {
    const { local, account, studio, aside } = settings.themes!;
    let own: 'draft' | 'account' | undefined;
    if (local === APPLIED_DRAFT) own = 'draft';
    else if (!local && studio) own = 'account';
    return {
        /** This device has a theme of its own. */
        here: local !== '',
        /** The official theme, also when it is the one under the person's own. */
        choice: local && local !== APPLIED_DRAFT ? local : account,
        /** The theme of the Studio on the page: this device's draft, or the account's. */
        own,
        /** The theme the account got from the Studio, in use or not. */
        published: studio || aside,
        dashboard: settings.dashboardTheme() ?? ''
    };
};

type Appearance = ReturnType<typeof read>;

/** What a person chose. A change shows at once, and goes back if it could not be kept. */
export function useAppearance(settings: UserSettings) {
    const [kept, setKept] = useState(() => read(settings));
    const [shown, expect] = useOptimistic(
        kept,
        (now: Appearance, change: Partial<Appearance>) => ({
            ...now,
            ...change
        })
    );
    const [, startTransition] = useTransition();

    const change = useCallback(
        (next: Partial<Appearance>, write: () => Promise<void>) =>
            startTransition(async () => {
                expect(next);
                try {
                    await write();
                } catch (error) {
                    console.error(
                        '[appearance] could not keep a choice',
                        error
                    );
                    toast(globalize.translate('ErrorDefault'));
                }
                startTransition(() => setKept(read(settings)));
            }),
        [expect, settings]
    );

    return {
        ...shown,
        choose: (choice: string, here: boolean) =>
            change({ choice, here, own: undefined }, () =>
                settings.chooseTheme(choice, here)
            ),
        chooseOwn: () =>
            change({ here: false, own: 'account' }, () =>
                settings.takeBackTheme()
            ),
        followAccount: () => {
            const { account, studio } = settings.themes!;
            change(
                {
                    here: false,
                    choice: account,
                    own: studio ? 'account' : undefined
                },
                () => settings.applyDraft(false)
            );
        },
        chooseForDashboard: (dashboard: string) =>
            change({ dashboard }, () =>
                settings.chooseDashboardTheme(dashboard)
            )
    };
}
