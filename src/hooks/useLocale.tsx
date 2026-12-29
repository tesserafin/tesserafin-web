import type { Locale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import { useEffect, useMemo, useState } from 'react';

import {
    resolveDateTimeLocale,
    resolveLocale
} from 'lib/globalize/resolveLocale';
import { fetchLocale, normalizeLocale } from 'utils/dateFnsLocale';

import { useUserSettings } from './useUserSettings';

export function useLocale() {
    const { dateTimeLocale: dateTimeSetting, language } = useUserSettings();
    const [dateFnsLocale, setDateFnsLocale] = useState<Locale>(enUS);

    const locale: string = useMemo(() => resolveLocale(language), [language]);

    const dateTimeLocale: string = useMemo(
        () => resolveDateTimeLocale(dateTimeSetting, locale),
        [dateTimeSetting, locale]
    );

    useEffect(() => {
        const fetchDateFnsLocale = async () => {
            try {
                const dfLocale = await fetchLocale(
                    normalizeLocale(dateTimeLocale)
                );
                setDateFnsLocale(dfLocale);
            } catch (err) {
                console.warn('[useLocale] failed to fetch dateFns locale', err);
            }
        };

        void fetchDateFnsLocale();
    }, [dateTimeLocale]);

    return {
        locale,
        dateTimeLocale,
        dateFnsLocale
    };
}
