import { appRouter } from 'components/router/appRouter';

import type { Archive } from './openComic';

/** A ZIP, from its bytes or from an address: of that one, only the parts that are asked for come. */
export async function readZip(source: Blob | string) {
    const {
        BlobReader,
        BlobWriter,
        HttpRangeReader,
        TextWriter,
        ZipReader,
        configure
    } = await import('@zip.js/zip.js/lib/zip-core-native.js');
    configure({ useWebWorkers: false });
    const reader = new ZipReader(
        typeof source === 'string'
            ? new HttpRangeReader(source)
            : new BlobReader(source)
    );
    const entries = new Map(
        (await reader.getEntries()).flatMap((entry) =>
            entry.directory ? [] : [[entry.filename, entry]]
        )
    );
    return {
        names: [...entries.keys()],
        loadText: (name: string) =>
            entries.get(name)?.getData(new TextWriter()) ?? null,
        loadBlob: (name: string, type?: string) =>
            entries.get(name)?.getData(new BlobWriter(type)) ?? null,
        getSize: (name: string) => entries.get(name)?.uncompressedSize ?? 0
    };
}

export type Zip = Awaited<ReturnType<typeof readZip>>;

/** RAR, 7z and TAR. These can only be read from their start, so it is done once for all of it. */
export async function readArchive(file: Blob): Promise<Archive> {
    const { Archive: Reader } = await import('libarchive.js');
    Reader.init({
        // `webpack.common.js` puts it there.
        workerUrl: `${appRouter.baseUrl()}/libraries/worker-bundle.js`
    });
    const archive = await Reader.open(file as File);
    await archive.extractFiles();
    const files = new Map<string, File>(
        (await archive.getFilesArray()).map(
            ({ file: one, path }: { file: File; path: string }) => [
                path + one.name,
                one
            ]
        )
    );
    return {
        names: [...files.keys()],
        loadText: (name) => files.get(name)?.text() ?? null,
        loadBlob: (name, type) => {
            const one = files.get(name);
            return one ? Promise.resolve(one.slice(0, one.size, type)) : null;
        }
    };
}
