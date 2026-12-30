import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/** The dialog of a library belongs to the dashboard; only its other fields are left out of the first run. */
const SHARED = '../dashboard/features/libraries/components';

/**
 * What the first run asks, field by field. #129 and #139 allow a question only when the server cannot
 * tell the answer by itself, and fewer than ten of them: a new field has to be declared here.
 */
const FIELDS: Record<string, string[]> = {
    'steps/Start.tsx': ['the name of the server'],
    'steps/User.tsx': [
        'the name of the administrator',
        'their password',
        'their password'
    ],
    [`${SHARED}/LibraryDialog.tsx`]: ['the libraries', 'the libraries'],
    [`${SHARED}/FolderPicker.tsx`]: ['the libraries'],
    'steps/Posters.tsx': ['the key of the posters'],
    'steps/Packs.tsx': [
        'the packs',
        'the packs',
        'the packs',
        'what leads the navigation'
    ],
    'steps/RemoteAccess.tsx': ['the access from outside']
};

const FIELD =
    /<(TextField|SelectField|Select|Checkbox|RadioGroup|Switch|Autocomplete|Slider|input|select|textarea)\b/g;

const fieldsOf = (file: string) =>
    readFileSync(join(__dirname, file), 'utf8').match(FIELD)?.length ?? 0;

describe('the questions of the first run', () => {
    it('are fewer than ten', () => {
        expect(new Set(Object.values(FIELDS).flat()).size).toBe(8);
    });

    it('are all declared', () => {
        const found = ['steps', 'components']
            .flatMap((folder) =>
                readdirSync(join(__dirname, folder)).map(
                    (file) => `${folder}/${file}`
                )
            )
            .concat(`${SHARED}/LibraryDialog.tsx`, `${SHARED}/FolderPicker.tsx`)
            .filter((file) => fieldsOf(file))
            .map((file) => [file, fieldsOf(file)]);
        expect(Object.fromEntries(found)).toEqual(
            Object.fromEntries(
                Object.entries(FIELDS).map(([file, all]) => [file, all.length])
            )
        );
    });
});
