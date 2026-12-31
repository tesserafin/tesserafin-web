import alert from 'components/alert';
import dialogHelper from 'components/dialogHelper/dialogHelper';
import loading from 'components/loading/loading';
import { PluginType } from 'constants/pluginType';
import globalize from 'lib/globalize';
import type { BaseItemDto } from 'lib/tesserafin-sdk/generated/models/base-item-dto';
import Events from 'utils/events';

/** The end of a book, in what this player counts its place in. */
const LENGTH = 1000;
const TICKS_PER_MILLISECOND = 10000;

const FORMATS = /\.(epub|mobi|azw|azw3|fb2|fbz|fb2\.zip|pdf|cbz|cbr|cb7|cbt)$/i;

interface PlayOptions {
    items: BaseItemDto[];
    startIndex?: number;
    startPositionTicks?: number;
}

/** Reads books: EPUB, Kindle and FictionBook, comics and PDF files. */
export class BookPlayer {
    name = 'Book Player';
    type = PluginType.MediaPlayer;
    id = 'bookplayer';
    priority = 1;

    /** What the playback manager reports of. Only once there is a page. */
    streamInfo: {
        started: boolean;
        ended: boolean;
        item: BaseItemDto;
        mediaSource: { Id?: string };
    } | null = null;

    #item: BaseItemDto | null = null;
    #progress = 0;
    #element: HTMLElement | null = null;
    #close?: () => void;

    async play(options: PlayOptions) {
        this.stop();
        this.streamInfo = null;
        const item = options.items[options.startIndex ?? 0];
        this.#item = item;
        this.#progress =
            (options.startPositionTicks ?? 0) /
            (LENGTH * TICKS_PER_MILLISECOND);

        loading.show();
        const element = dialogHelper.createDialog({
            id: 'bookPlayer',
            size: 'fullscreen',
            autoFocus: false,
            scrollY: false,
            removeOnClose: true
        });
        this.#element = element;
        dialogHelper.open(element);
        element.addEventListener('close', this.#onClosed, { once: true });

        // The players are loaded with the application: what a book needs is not.
        const { messageOf, readBook } = await import(
            'apps/modern/features/bookReader/readBook'
        );
        if (this.#element !== element) return;

        const reading = readBook(item, {
            element,
            startAt: this.#progress,
            onMove: ({ progress }) => {
                this.#progress = progress;
                // Reported at once: a page is turned once a minute.
                Events.trigger(this, 'pause');
            },
            onExit: () => this.stop()
        });
        this.#close = reading.close;
        try {
            await reading.opened;
        } catch (error) {
            console.error('[bookPlayer] could not open', error);
            this.stop();
            alert(globalize.translate(messageOf(error))).catch(() => undefined);
            throw error;
        }

        if (this.#element !== element) return;
        loading.hide();
        this.streamInfo = {
            started: true,
            ended: false,
            item,
            mediaSource: { Id: item.Id }
        };
    }

    #onClosed = () => this.stop();

    stop() {
        const element = this.#element;
        if (!element) return;
        this.#element = null;
        loading.hide();

        // A book left before its first page was not read, and keeps its place.
        if (this.streamInfo)
            Events.trigger(this, 'stopped', [{ src: this.#item }]);

        element.removeEventListener('close', this.#onClosed);
        dialogHelper.close(element);
        this.#close?.();
        this.#close = undefined;
    }

    destroy() {
        this.stop();
    }

    currentItem() {
        return this.#item;
    }

    currentTime() {
        return this.#progress * LENGTH;
    }

    duration() {
        return LENGTH;
    }

    getBufferedRanges() {
        return [{ start: 0, end: LENGTH * TICKS_PER_MILLISECOND }];
    }

    volume() {
        return 100;
    }

    isMuted() {
        return false;
    }

    paused() {
        return false;
    }

    seekable() {
        return true;
    }

    canPlayMediaType(mediaType?: string | null) {
        return mediaType?.toLowerCase() === 'book';
    }

    canPlayItem(item: BaseItemDto) {
        return FORMATS.test(item.Path ?? '');
    }
}

export default BookPlayer;
