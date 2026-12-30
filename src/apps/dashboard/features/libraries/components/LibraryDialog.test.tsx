// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TesserafinApi, VirtualFolderInfo } from 'lib/tesserafin-sdk';

import { LibraryDialog } from './LibraryDialog';

const { addVirtualFolder, updateLibraryOptions } = vi.hoisted(() => ({
    addVirtualFolder: vi.fn(),
    updateLibraryOptions: vi.fn()
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));
vi.mock('lib/tesserafin-sdk', () => ({
    getLibraryStructureApi: () => ({ addVirtualFolder, updateLibraryOptions })
}));
vi.mock('hooks/useCultures', () => ({
    useCultures: () => ({
        data: [
            { TwoLetterISOLanguageName: 'en', DisplayName: 'English' },
            { TwoLetterISOLanguageName: 'fr', DisplayName: 'French' },
            { TwoLetterISOLanguageName: '', DisplayName: 'Ancient Greek' }
        ]
    })
}));
vi.mock('./FolderPicker', () => ({
    FolderPicker: ({ onPick }: { onPick: (path: string) => void }) => (
        <button type='button' id='pick' onClick={() => onPick('/media/new')}>
            pick
        </button>
    )
}));

const FILMS: VirtualFolderInfo = {
    Name: 'Films',
    ItemId: 'a1',
    CollectionType: 'movies',
    Locations: ['/media/films', '/media/old'],
    LibraryOptions: {
        CreatePreviews: false,
        PreferredMetadataLanguage: 'fr',
        SaveNfo: true,
        SubtitleDownloadLanguages: ['fre'],
        UseOnlineSources: true
    }
};

let root: Root;
const onSaved = vi.fn();

const show = (props: Partial<React.ComponentProps<typeof LibraryDialog>>) =>
    act(async () =>
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <LibraryDialog
                    api={{} as TesserafinApi}
                    onClose={() => undefined}
                    onSaved={onSaved}
                    {...props}
                />
            </QueryClientProvider>
        )
    );

const find = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const click = (selector: string) => act(async () => find(selector)?.click());
const labels = () =>
    [...document.querySelectorAll('.MuiFormControlLabel-root')].map(
        (label) => label.textContent
    );
const submit = () => find<HTMLButtonElement>('button[type="submit"]');

describe('the dialog of a library', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        localStorage.clear();
        vi.clearAllMocks();
        addVirtualFolder.mockResolvedValue({});
        updateLibraryOptions.mockResolvedValue({});
        root = createRoot(
            document.body.appendChild(document.createElement('div'))
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    it('adds a library with one request, once it has a folder', async () => {
        await show({});
        expect(submit()?.disabled).toBe(true);
        await click('.btnAddFolder');
        await click('#pick');
        await click('button[type="submit"]');

        expect(addVirtualFolder).toHaveBeenCalledExactlyOnceWith({
            name: 'Movies',
            collectionType: 'movies',
            refreshLibrary: true,
            addVirtualFolderDto: {
                LibraryOptions: {
                    CreatePreviews: true,
                    UseOnlineSources: true,
                    PathInfos: [{ Path: '/media/new' }]
                }
            }
        });
        await act(() =>
            vi.waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
        );
    });

    it('asks for the type, the name and the folders only during the first run', async () => {
        await show({ firstRun: true });
        expect(find('#selectLibraryType')).not.toBeNull();
        expect(find('#txtLibraryName')).not.toBeNull();
        expect(find('#selectLibraryLanguage')).toBeNull();
        expect(labels()).toEqual([]);
    });

    it('saves the folders with the options, and keeps what it does not show', async () => {
        await show({ library: FILMS });
        expect(find('#selectLibraryType')).toBeNull();
        expect(labels()).toEqual(['LibraryPreviews']);
        await click('[aria-label="ButtonRemove — /media/old"]');
        await click('.btnAddFolder');
        await click('#pick');
        await click('.MuiFormControlLabel-root input');
        await click('button[type="submit"]');

        expect(updateLibraryOptions).toHaveBeenCalledExactlyOnceWith({
            updateLibraryOptionsDto: {
                Id: 'a1',
                LibraryOptions: {
                    ...FILMS.LibraryOptions,
                    CreatePreviews: true,
                    PathInfos: [
                        { Path: '/media/films' },
                        { Path: '/media/new' }
                    ]
                }
            }
        });
    });

    it('offers the languages that titles exist in', async () => {
        await show({ library: FILMS });
        expect(
            [...document.querySelectorAll('#selectLibraryLanguage option')].map(
                ({ textContent }) => textContent
            )
        ).toEqual(['LibraryLanguageOfServer', 'English', 'French']);
    });

    it('shows the files next to the media in expert mode', async () => {
        localStorage.setItem('expertMode', 'true');
        await show({ library: FILMS });
        expect(labels()).toEqual([
            'LibraryPreviews',
            'LibraryOnlineSources',
            'LibrarySaveNfo',
            'LibrarySaveWithMedia'
        ]);
    });

    it('sends the folder of the collections back without showing it', async () => {
        await show({
            library: {
                ...FILMS,
                CollectionType: 'boxsets',
                Locations: ['/data/collections']
            }
        });
        expect(find('.btnAddFolder')).toBeNull();
        expect(labels()).toEqual([]);
        await click('button[type="submit"]');
        expect(
            updateLibraryOptions.mock.calls[0][0].updateLibraryOptionsDto
                .LibraryOptions.PathInfos
        ).toEqual([{ Path: '/data/collections' }]);
    });

    it('stays open and says so when the server refuses', async () => {
        updateLibraryOptions.mockRejectedValue(new Error('404'));
        await show({ library: FILMS });
        await click('button[type="submit"]');
        // React Query tells the component on a later turn.
        await act(() =>
            vi.waitFor(() =>
                expect(find('[role="alert"]')?.textContent).toBe(
                    'LibrarySaveError'
                )
            )
        );
        expect(onSaved).not.toHaveBeenCalled();
    });
});
