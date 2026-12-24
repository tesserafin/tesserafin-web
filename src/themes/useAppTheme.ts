import { useEffect, useState } from 'react';

import { EventType } from 'constants/eventType';
import Events, { type Event } from 'utils/events';

import {
    DEFAULT_THEME_ID,
    getDefaultThemeEntry,
    getThemeEntry
} from './registry';
import { useInteractionProfiles } from './useInteractionProfiles';

/**
 * The id of the theme to show, once `<html>` names it: its tokens are scoped by those attributes.
 * An id this build does not have (one stored by another version) stands for the default theme.
 */
export function useAppTheme(): string {
    const [requested, setRequested] = useState(DEFAULT_THEME_ID);
    const entry = getThemeEntry(requested) ?? getDefaultThemeEntry();

    useEffect(() => {
        const handler = (_e: Event, id: string) => setRequested(id);
        Events.on(document, EventType.THEME_CHANGE, handler);
        return () => Events.off(document, EventType.THEME_CHANGE, handler);
    }, []);

    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-rf-theme', entry.tokenThemeId ?? entry.id);
        root.setAttribute('data-rf-mode', entry.defaultMode);
    }, [entry]);

    useInteractionProfiles(entry.id);

    return entry.id;
}
