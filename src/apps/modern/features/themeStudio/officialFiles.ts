/**
 * Puts the files of the official theme a draft is based on into the draft's package.
 *
 * A copy names the same files as its source, but their bytes are static assets of the app, not part
 * of the copy: they are read here, once the draft exists. This also repairs a draft whose stored
 * files were lost, for the files the app still ships.
 */

import {
    type ThemePackageFile,
    type ThemePackageFiles,
    toPackageFile
} from 'themes/platform/themePackage';
import cinema from 'ui/tokens/official.cinema.files';
import edition from 'ui/tokens/official.edition.files';
import vibrant from 'ui/tokens/official.vibrant.files';

import type { ThemeDraft } from './draftFormat';

const OFFICIAL_FILES: Readonly<
    Record<string, Readonly<Record<string, string>>>
> = {
    'official.edition': edition,
    'official.cinema': cinema,
    'official.vibrant': vibrant
};

async function readFile(
    path: string,
    url: string
): Promise<ThemePackageFile | null> {
    try {
        const response = await fetch(url);
        if (!response.ok) return null;
        const file = toPackageFile(
            path,
            new Uint8Array(await response.arrayBuffer())
        );
        return 'message' in file ? null : file;
    } catch {
        // Offline: validation reports the file as missing.
        return null;
    }
}

/** The draft's files, plus those it names, lacks, and that its official source ships. */
export async function withOfficialFiles(
    draft: ThemeDraft,
    files: ThemePackageFiles
): Promise<ThemePackageFiles> {
    const shipped = OFFICIAL_FILES[draft.basedOn.id] ?? {};
    const missing = (draft.manifest.fonts ?? []).filter(
        ({ file }) => !files[file] && typeof shipped[file] === 'string'
    );
    const read = await Promise.all(
        missing.map(({ file }) => readFile(file, shipped[file]))
    );
    return {
        ...files,
        ...Object.fromEntries(
            read
                .filter((file): file is ThemePackageFile => file !== null)
                .map((file) => [file.path, file])
        )
    };
}
