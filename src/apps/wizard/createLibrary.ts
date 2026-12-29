import {
    getLibraryApi,
    getLibraryStructureApi,
    type TesserafinApi
} from 'lib/tesserafin-sdk';
import type { CollectionType } from 'lib/tesserafin-sdk/generated/models/collection-type';
import type { CollectionTypeOptions } from 'lib/tesserafin-sdk/generated/models/collection-type-options';
import type { LibraryOptionInfoDto } from 'lib/tesserafin-sdk/generated/models/library-option-info-dto';

export interface NewLibrary {
    name: string;
    /** `mixed` when the folders hold movies and series together. */
    type: string;
    paths: string[];
}

type Sources = LibraryOptionInfoDto[] | null | undefined;

const names = (
    sources: Sources,
    keep: (source: LibraryOptionInfoDto) => boolean
) => (sources ?? []).filter(keep).map((source) => source.Name ?? '');

const all = (sources: Sources) => names(sources, () => true);
const on = (sources: Sources) =>
    names(sources, (source) => !!source.DefaultEnabled);
const off = (sources: Sources) =>
    names(sources, (source) => !source.DefaultEnabled);

/**
 * Creates a library with what the server proposes for its type. The dashboard has all the options.
 * It is scanned at the end of the first run, not before.
 */
export async function createLibrary(
    api: TesserafinApi,
    { name, type, paths }: NewLibrary
) {
    const collectionType = type === 'mixed' ? undefined : type;
    const { data: sources } = await getLibraryApi(api).getLibraryOptionsInfo({
        libraryContentType: collectionType as CollectionType | undefined,
        isNewLibrary: true
    });

    await getLibraryStructureApi(api).addVirtualFolder({
        name,
        collectionType: collectionType as CollectionTypeOptions | undefined,
        refreshLibrary: false,
        addVirtualFolderDto: {
            LibraryOptions: {
                EnableRealtimeMonitor: true,
                EnableLUFSScan: true,
                PathInfos: paths.map((Path) => ({ Path })),
                MetadataSavers: on(sources.MetadataSavers),
                LocalMetadataReaderOrder: all(sources.MetadataReaders),
                SubtitleFetcherOrder: all(sources.SubtitleFetchers),
                DisabledSubtitleFetchers: off(sources.SubtitleFetchers),
                LyricFetcherOrder: all(sources.LyricFetchers),
                DisabledLyricFetchers: off(sources.LyricFetchers),
                MediaSegmentProviderOrder: all(sources.MediaSegmentProviders),
                DisabledMediaSegmentProviders: off(
                    sources.MediaSegmentProviders
                ),
                TypeOptions: (sources.TypeOptions ?? []).map((kind) => ({
                    Type: kind.Type,
                    MetadataFetchers: on(kind.MetadataFetchers),
                    MetadataFetcherOrder: all(kind.MetadataFetchers),
                    ImageFetchers: on(kind.ImageFetchers),
                    ImageFetcherOrder: all(kind.ImageFetchers),
                    SimilarItemProviders: on(kind.SimilarItemProviders),
                    SimilarItemProviderOrder: all(kind.SimilarItemProviders)
                }))
            }
        }
    });
}
