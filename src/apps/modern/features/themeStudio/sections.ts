import { VOCABULARY, type Group } from 'themes/platform/vocabulary';

const { page, ...groups } = VOCABULARY.fields;
const { margin, ...pages } = page.fields;

/** The parts of the Studio's form: each group of the table, all pages, and each page on its own. */
export const SECTIONS: ReadonlyMap<string, Group> = new Map([
    ...Object.entries<Group>(groups),
    ['page', { type: 'group', label: page.label, fields: { margin } }] as const,
    ...Object.entries<Group>(pages).map(
        ([key, one]) => [`page.${key}`, one] as const
    )
]);

/** Whether a part is about pages rather than what is on them. */
export const isPages = (section: string) => /^page\b/.test(section);
