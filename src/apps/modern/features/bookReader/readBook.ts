import { ServerConnections } from 'lib/serverConnections';
import { getItemDownloadUrl } from 'lib/tesserafin-sdk/downloadUrl';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import { renderComponent } from 'utils/reactUtils';

import { BookView, type Where } from './BookView';
import { BookError } from './book';
import { BookReader } from './components/BookReader';
import { keepDirection, readDirection } from './look';
import { openBookAt } from './openBook';

const PROBLEMS = {
    protected: 'BookIsProtected',
    password: 'BookHasPassword',
    unknown: 'BookFormatUnknown'
};

/** What to tell the reader of a book that did not open. */
export const messageOf = (error: unknown) =>
    error instanceof BookError ? PROBLEMS[error.problem] : 'BookUnreadable';

async function findBook(item: BaseItemDto) {
    const api = ServerConnections.getTesserafinApi(item.ServerId ?? undefined);
    if (!api || !item.Id) throw new Error('no server for this book');
    return openBookAt(
        await getItemDownloadUrl(api, { itemId: item.Id }),
        item.Path ?? ''
    );
}

interface Reading {
    element: HTMLElement;
    /** Where it was left, from 0 to 1. */
    startAt: number;
    onMove: (where: Where) => void;
    onExit: () => void;
}

/** Opens a book in an element. `opened` waits for its first page, or for `close` if that comes before. */
export function readBook(
    item: BaseItemDto,
    { element, startAt, onMove, onExit }: Reading
) {
    const series = item.SeriesName || item.Id || '';
    let isClosed = false;
    let view: BookView | undefined;

    const opening = (async () => {
        const book = await findBook(item);
        if (isClosed) {
            book.destroy?.();
            return;
        }
        if (book.loadSheet) book.dir = readDirection(series) ?? book.dir;
        view = new BookView(book);
        return view;
    })();

    let unmount: (() => void) | undefined;
    let settle: (() => void) | undefined;
    const opened = new Promise<void>((resolve, reject) => {
        settle = resolve;
        unmount = renderComponent(
            BookReader,
            {
                title: item.Name ?? '',
                opening,
                startAt,
                onTurnAround: (isRightToLeft: boolean) =>
                    keepDirection(series, isRightToLeft ? 'rtl' : 'ltr'),
                onOpen: (shown: BookView) => {
                    // What it says from here on is the reader's doing.
                    shown.addEventListener('relocate', () =>
                        onMove(shown.where)
                    );
                    resolve();
                },
                onFail: reject,
                onExit
            },
            element
        );
    });

    return {
        opened,
        close: () => {
            isClosed = true;
            settle?.();
            unmount?.();
            view?.destroy();
        }
    };
}
