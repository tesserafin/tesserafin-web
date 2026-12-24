import { VOCABULARY, type Group } from 'themes/platform/vocabulary';

const { page, ...groups } = VOCABULARY.fields;

/** The parts of the Studio's form: each group of the table, and each page on its own. */
export const SECTIONS: ReadonlyMap<string, Group> = new Map([
    ...Object.entries<Group>(groups),
    ...Object.entries<Group>(page.fields).map(
        ([key, group]) => [`page.${key}`, group] as const
    )
]);
