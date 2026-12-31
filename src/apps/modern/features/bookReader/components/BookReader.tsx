import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import React, {
    type CSSProperties,
    type FC,
    useCallback,
    useEffect,
    useId,
    useRef,
    useState
} from 'react';
import Screenfull from 'screenfull';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';
import { getKeyName } from 'scripts/keyboardNavigation';
import { Icon, type IconName } from 'ui/components/Icon/Icon';

import type { BookView, Where } from '../BookView';
import type { Chapter } from '../book';
import {
    PAPERS,
    SCALES,
    keepLook,
    nextPaper,
    nextScale,
    readLook,
    sheetsOf
} from '../look';

import './bookReader.scss';

export interface BookReaderProps {
    title: string;
    /** The book, once it is here. None if the reader was left before. */
    opening: Promise<BookView | undefined>;
    /** Where it was left, from 0 to 1. */
    startAt: number;
    /** A comic is read the other way round from now on. */
    onTurnAround: (isRightToLeft: boolean) => void;
    /** The first page is there. */
    onOpen: (view: BookView) => void;
    onFail: (error: unknown) => void;
    onExit: () => void;
}

const complain = (error: unknown) => {
    console.error('[bookPlayer] the page could not be shown', error);
};

const Command: FC<{
    icon: IconName;
    label: string;
    disabled?: boolean;
    /** For what is on or off. */
    pressed?: boolean;
    onClick: () => void;
}> = ({ icon, label, disabled, pressed, onClick }) => (
    <button
        type='button'
        data-rf-slot='icon-button'
        title={label}
        aria-label={label}
        // Not `disabled`: the focus of a remote would be lost with it.
        aria-disabled={disabled || undefined}
        aria-pressed={pressed}
        onClick={disabled ? undefined : onClick}
    >
        <Icon name={icon} />
    </button>
);

const Contents: FC<{
    chapters: Chapter[];
    current?: Chapter;
    onChoose: (href: string) => void;
}> = ({ chapters, current, onChoose }) => (
    <ol>
        {chapters.map((chapter, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: two chapters may be called the same and never move.
            <li key={index}>
                <button
                    type='button'
                    aria-current={chapter === current || undefined}
                    // biome-ignore lint/a11y/noAutofocus: a contents list opens at the chapter one reads.
                    autoFocus={chapter === current}
                    disabled={!chapter.href}
                    onClick={() => chapter.href && onChoose(chapter.href)}
                >
                    {chapter.label}
                </button>
                {!!chapter.subitems?.length && (
                    <Contents
                        chapters={chapter.subitems}
                        current={current}
                        onChoose={onChoose}
                    />
                )}
            </li>
        ))}
    </ol>
);

/** Where on the screen a click in a page of the book is: its document is as wide as the chapter. */
function screenPlaceOf(event: MouseEvent) {
    const frame = event.view?.frameElement as HTMLElement | null | undefined;
    if (!frame) return event.clientX;
    const { left, width } = frame.getBoundingClientRect();
    return left + event.clientX * (width / (frame.clientWidth || width));
}

const stopsIn = (group: Element) => [
    ...group.querySelectorAll<HTMLElement>('button, input')
];

export const BookReader: FC<BookReaderProps> = ({
    title,
    opening,
    startAt,
    onTurnAround,
    onOpen,
    onFail,
    onExit
}) => {
    const reader = useRef<HTMLDivElement>(null);
    const page = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<BookView | null>(null);
    const [where, setWhere] = useState<Where>({ progress: startAt });
    /** Where the line was moved to: the page found there begins a little before. */
    const [held, setHeld] = useState<number | null>(null);
    const [canGoBack, setCanGoBack] = useState(false);
    const [look, setLook] = useState(readLook);
    const [hasContents, setHasContents] = useState(false);
    /** Pictures can have the whole screen. */
    const [isBare, setIsBare] = useState(false);
    // What the view knows of its pages: this only says that it changed.
    const [, setSheetsChange] = useState(0);
    const onSheetsChange = useCallback(
        () => setSheetsChange((changes) => changes + 1),
        []
    );
    const [isFullscreen, setIsFullscreen] = useState(Screenfull.isFullscreen);
    const contentsTitle = useId();

    // The first look goes in with the book: what follows is a change of it.
    const firstLook = useRef(look);
    const calls = useRef({ startAt, onOpen, onFail });

    useEffect(() => {
        let isGone = false;
        const {
            startAt: start,
            onOpen: opened,
            onFail: failed
        } = calls.current;
        const open = async () => {
            const book = await opening;
            const host = page.current;
            if (isGone || !host || !book) return;
            const { before, after } = sheetsOf(firstLook.current);
            book.setStyles(before, after, firstLook.current.scale);
            book.addEventListener('relocate', () => {
                setWhere(book.where);
                setCanGoBack(book.canGoBack);
            });
            book.addEventListener('zoom', onSheetsChange);
            await book.open(host, start);
            if (isGone) return;
            setView(book);
            host.focus();
            opened(book);
        };
        open().catch((error: unknown) => {
            if (!isGone) failed(error);
        });
        return () => {
            isGone = true;
        };
    }, [opening, onSheetsChange]);

    useEffect(() => {
        if (!view) return;
        const { before, after } = sheetsOf(look);
        view.setStyles(before, after, look.scale);
        if (look !== firstLook.current) keepLook(look);
    }, [view, look]);

    useEffect(() => {
        if (!Screenfull.isEnabled) return;
        const wasFullscreen = Screenfull.isFullscreen;
        const onChange = () => setIsFullscreen(Screenfull.isFullscreen);
        Screenfull.on('change', onChange);
        return () => {
            Screenfull.off('change', onChange);
            if (Screenfull.isFullscreen && !wasFullscreen)
                Screenfull.exit().catch(complain);
        };
    }, []);

    /** Up and down go between the bars, the page and the line. */
    const moveBetween = useCallback((step: -1 | 1) => {
        if (!reader.current) return;
        const groups = [
            ...reader.current.querySelectorAll<HTMLElement>('[data-stops]')
        ];
        const at = groups.findIndex((group) =>
            group.contains(document.activeElement)
        );
        const from = at < 0 ? groups.indexOf(page.current as HTMLElement) : at;
        const next = groups[from + step];
        if (next) (stopsIn(next)[0] ?? next).focus();
    }, []);

    const onKey = useCallback(
        (event: KeyboardEvent) => {
            if (!view || event.defaultPrevented) return;
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            // Something the application shows above the reader has the keys pressed in it.
            const target = event.target as Node | null;
            if (
                target?.ownerDocument === document &&
                target !== document.body &&
                !reader.current?.contains(target)
            )
                return;
            // The list of chapters is open: the keys are for it.
            if (reader.current?.querySelector('[role="dialog"]')) return;

            const active = document.activeElement;
            const group = active?.closest('[data-stops]');
            const isOnPage = !group || group === page.current;
            const isOnLine = active instanceof HTMLInputElement;
            const key = getKeyName(event);
            const act = () => {
                switch (key) {
                    case 'ArrowLeft':
                    case 'ArrowRight': {
                        const isLeft = key === 'ArrowLeft';
                        const side = isLeft ? 'left' : 'right';
                        if (isOnPage)
                            return view.pan(side) ? true : view.turn(side);
                        if (isOnLine) return false;
                        const stops = stopsIn(group);
                        stops[
                            stops.indexOf(active as HTMLElement) +
                                (isLeft ? -1 : 1)
                        ]?.focus();
                        return;
                    }
                    case 'ArrowUp':
                    case 'ArrowDown': {
                        const isUp = key === 'ArrowUp';
                        if (isOnPage && view.pan(isUp ? 'up' : 'down')) return;
                        // The bars come back first.
                        if (isBare) return setIsBare(false);
                        return moveBetween(isUp ? -1 : 1);
                    }
                    case 'KeyJ':
                        return view.turn('left');
                    case 'KeyL':
                        return view.turn('right');
                    case 'PageUp':
                        return view.readOn(-1);
                    case 'PageDown':
                        return view.readOn(1);
                    case 'Space':
                        if (!isOnPage) return false;
                        return view.readOn(event.shiftKey ? -1 : 1);
                    case 'Home':
                        return isOnLine ? false : view.goToProgress(0);
                    case 'End':
                        return isOnLine ? false : view.goToProgress(1);
                    case 'Escape':
                        return onExit();
                    default:
                        return false;
                }
            };
            const done = act();
            if (done === false) return;
            event.preventDefault();
            setHeld(null);
            Promise.resolve(done).catch(complain);
        },
        [view, isBare, moveBetween, onExit]
    );

    /** The outer thirds of the page turn it. The middle of a picture gives it the whole screen, or not. */
    const onPress = useCallback(
        (event: MouseEvent) => {
            const box = page.current?.getBoundingClientRect();
            const selection = event.view?.getSelection();
            if (!view || !box || event.defaultPrevented) return;
            if (event.button || (selection && !selection.isCollapsed)) return;
            const place = (screenPlaceOf(event) - box.left) / box.width;
            if (place < 1 / 3) view.turn('left')?.catch(complain);
            else if (place > 2 / 3) view.turn('right')?.catch(complain);
            else if (view.sheets) setIsBare((isBareNow) => !isBareNow);
        },
        [view]
    );

    useEffect(() => {
        const host = page.current;
        if (!view || !host) return;
        const watch = (event: Event) => {
            const { detail } = event as CustomEvent<Document>;
            detail.addEventListener('keydown', onKey);
            detail.addEventListener('click', onPress);
            watched.push(detail);
        };
        const onSwipe = (event: Event) => {
            view.turn((event as CustomEvent).detail)?.catch(complain);
        };
        const watched = view.documents;
        for (const shown of watched) {
            shown.addEventListener('keydown', onKey);
            shown.addEventListener('click', onPress);
        }
        view.addEventListener('document', watch);
        view.addEventListener('swipe', onSwipe);
        document.addEventListener('keydown', onKey);
        host.addEventListener('click', onPress);
        return () => {
            view.removeEventListener('document', watch);
            view.removeEventListener('swipe', onSwipe);
            document.removeEventListener('keydown', onKey);
            host.removeEventListener('click', onPress);
            for (const shown of watched) {
                shown.removeEventListener('keydown', onKey);
                shown.removeEventListener('click', onPress);
            }
        };
    }, [view, onKey, onPress]);

    const go = (move: Promise<void> | undefined) => move?.catch(complain);
    const percent = new Intl.NumberFormat(
        globalize.getCurrentDateTimeLocale() || undefined,
        { style: 'percent' }
    ).format(Math.floor(where.progress * 100) / 100);
    const chapters = view?.book.toc ?? [];
    const sheets = view?.sheets;
    const count = view?.book.sections.length ?? 0;
    const shown = where.pages && [
        ...new Set([where.pages.first + 1, where.pages.last + 1])
    ];
    // A page has a number, which one can say to somebody else.
    const place = shown
        ? globalize.translate('PaginationPageLabel', shown.join('–'), count)
        : percent;
    // The line goes from page to page, or by hundredths of a text. So does a remote in a long book.
    const end = sheets ? Math.max(1, count - 1) : 1;
    const pageStep = layoutManager.tv ? Math.ceil(end / 100) : 1;
    const step = sheets ? pageStep : 0.01;
    const at = held ?? where.progress;
    const { page: paper, ink } = PAPERS[look.paper];

    return (
        <div
            ref={reader}
            className={isBare ? 'rf-book rf-book--bare' : 'rf-book'}
            data-sheets={sheets ? '' : undefined}
            style={
                {
                    '--rf-book-page': paper,
                    '--rf-book-ink': ink
                } as CSSProperties
            }
        >
            <div className='rf-book__top rf-book__bar' data-stops=''>
                <Command
                    icon='arrow_back'
                    label={globalize.translate('ButtonBack')}
                    onClick={onExit}
                />
                <div className='rf-book__names'>
                    <h1>{title}</h1>
                    {where.chapter?.label && <p>{where.chapter.label}</p>}
                </div>
                {canGoBack && (
                    <Command
                        icon='history'
                        label={globalize.translate('BookGoBack')}
                        onClick={() => go(view?.goBack())}
                    />
                )}
            </div>

            <div
                ref={page}
                className='rf-book__page'
                data-stops=''
                role='document'
                aria-label={title}
                // biome-ignore lint/a11y/noNoninteractiveTabindex: its keys turn the pages.
                tabIndex={0}
            />

            <div className='rf-book__bottom'>
                <div className='rf-book__line' data-stops='' dir='ltr'>
                    <input
                        type='range'
                        data-rf-slot='slider'
                        min={0}
                        max={end}
                        step={step}
                        value={sheets ? Math.round(at * end) : at}
                        disabled={!view}
                        style={
                            {
                                '--rf-slider-at': at
                            } as CSSProperties
                        }
                        aria-label={globalize.translate('BookPlace')}
                        aria-valuetext={[place, where.chapter?.label]
                            .filter(Boolean)
                            .join(' · ')}
                        onChange={(event) => {
                            const next = event.target.valueAsNumber / end;
                            setHeld(next);
                            go(view?.seek(next));
                        }}
                        onBlur={() => setHeld(null)}
                    />
                    <span
                        // As wide for every page: the line beside it keeps its length.
                        style={
                            shown && {
                                minWidth: `${3 * String(count).length + 4}ch`
                            }
                        }
                    >
                        {shown ? `${shown.join('–')} / ${count}` : percent}
                    </span>
                </div>
                <div className='rf-book__bar' data-stops=''>
                    <Command
                        icon='navigate_before'
                        label={globalize.translate('Previous')}
                        onClick={() => go(view?.turn('left'))}
                    />
                    <Command
                        icon='navigate_next'
                        label={globalize.translate('Next')}
                        onClick={() => go(view?.turn('right'))}
                    />
                    <span className='rf-book__gap' />
                    {chapters.length > 0 && (
                        <Command
                            icon='toc'
                            label={globalize.translate('TableOfContents')}
                            onClick={() => setHasContents(true)}
                        />
                    )}
                    {sheets && view && (
                        <>
                            <Command
                                icon='swap_horiz'
                                label={globalize.translate('BookRightToLeft')}
                                pressed={view.isRightToLeft}
                                onClick={() => {
                                    view.isRightToLeft = !view.isRightToLeft;
                                    onTurnAround(view.isRightToLeft);
                                    onSheetsChange();
                                }}
                            />
                            <Command
                                icon='zoom_out'
                                label={globalize.translate('Smaller')}
                                disabled={!sheets.canShrink}
                                onClick={() => sheets.step(-1)}
                            />
                            <Command
                                icon='zoom_in'
                                label={globalize.translate('Larger')}
                                disabled={!sheets.canGrow}
                                onClick={() => sheets.step(1)}
                            />
                        </>
                    )}
                    {!view?.isFixed && (
                        <>
                            <Command
                                icon='palette'
                                label={globalize.translate('BookPaper')}
                                onClick={() =>
                                    setLook({
                                        ...look,
                                        paper: nextPaper(look.paper)
                                    })
                                }
                            />
                            <Command
                                icon='text_decrease'
                                label={`${globalize.translate('LabelTextSize')}: ${globalize.translate('Smaller')}`}
                                disabled={look.scale === SCALES[0]}
                                onClick={() =>
                                    setLook({
                                        ...look,
                                        scale: nextScale(look.scale, -1)
                                    })
                                }
                            />
                            <Command
                                icon='text_increase'
                                label={`${globalize.translate('LabelTextSize')}: ${globalize.translate('Larger')}`}
                                disabled={look.scale === SCALES.at(-1)}
                                onClick={() =>
                                    setLook({
                                        ...look,
                                        scale: nextScale(look.scale, 1)
                                    })
                                }
                            />
                        </>
                    )}
                    {Screenfull.isEnabled && (
                        <Command
                            icon={
                                isFullscreen ? 'fullscreen_exit' : 'fullscreen'
                            }
                            label={globalize.translate(
                                isFullscreen ? 'ExitFullscreen' : 'Fullscreen'
                            )}
                            onClick={() => go(Screenfull.toggle())}
                        />
                    )}
                </div>
            </div>

            <Dialog
                open={hasContents}
                onClose={() => setHasContents(false)}
                // The reader is above everything the application shows.
                disablePortal
                fullWidth
                maxWidth='sm'
                slotProps={{
                    paper: { 'aria-labelledby': contentsTitle },
                    transition: { onExited: () => page.current?.focus() }
                }}
            >
                <DialogTitle id={contentsTitle}>
                    {globalize.translate('TableOfContents')}
                </DialogTitle>
                <DialogContent>
                    <nav className='rf-book__contents'>
                        <Contents
                            chapters={chapters}
                            current={where.chapter}
                            onChoose={(href) => {
                                setHasContents(false);
                                go(view?.goToAddress(href));
                            }}
                        />
                    </nav>
                </DialogContent>
            </Dialog>
        </div>
    );
};
