import type { ReactNode } from 'react';

/** A place one goes to, whatever shows the way there: the header, a column, a menu or a dock. */
export interface Destination {
    id: string;
    name: string;
    icon?: ReactNode;
    /** Its address in the application. */
    to?: string;
    /** Its address elsewhere, which opens beside the application. */
    href?: string;
    current?: boolean;
    /** The places it gathers, when it is not one itself. */
    within?: Destination[];
}

export interface DestinationSection {
    id: string;
    name?: string;
    destinations: Destination[];
}
