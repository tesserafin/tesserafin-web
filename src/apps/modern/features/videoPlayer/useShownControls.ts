import {
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react';
import { flushSync } from 'react-dom';

import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import { EventType } from 'constants/eventType';
import mouseManager from 'scripts/mouseManager';
import Events from 'utils/events';

const IDLE = 3000;

/** A hand that rests on the mouse is not one that moves it. */
const LEAST_MOVE = 10;

const PRESSES = ['pointerdown', 'touchstart'] as const;
const RELEASES = ['pointerup', 'touchend', 'touchcancel', 'dragend'] as const;
const PASSIVE = { capture: true, passive: true };

const isDialogOpen = () =>
    document.querySelector('.dialogContainer .dialog.opened') !== null;

export interface ShownControls {
    isShown: boolean;
    /** Shows them, or keeps them there. The focus goes to `target`, else stays where it is good. */
    show: (target?: HTMLElement | null) => void;
    hide: () => void;
    /** A menu or a dialog is open: it has the keys, and the controls stay. */
    isBusy: () => boolean;
    /** What had the focus when they went away. */
    lastFocused: RefObject<HTMLElement | null>;
}

interface ControlParts {
    /** All there is over the film. */
    root: RefObject<HTMLElement | null>;
    /** What the subtitles rise above. */
    foot: RefObject<HTMLElement | null>;
    /** What has the focus when nothing else has it. */
    main: RefObject<HTMLElement | null>;
}

/** The controls leave the film alone when nobody asks for them. */
export function useShownControls(
    { root, foot, main }: ControlParts,
    isMenuOpen: RefObject<boolean>
): ShownControls {
    const [isShown, setIsShown] = useState(true);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const isPressed = useRef(false);
    const lastFocused = useRef<HTMLElement>(null);

    const isBusy = useCallback(
        () => isMenuOpen.current || isDialogOpen(),
        [isMenuOpen]
    );

    const hide = useCallback(() => {
        clearTimeout(timer.current);
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && root.current?.contains(focused)) {
            lastFocused.current = focused;
            focused.blur();
        }
        mouseManager.hideCursor();
        setIsShown(false);
    }, [root]);

    const wait = useCallback(() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            if (isPressed.current || isBusy()) wait();
            else hide();
        }, IDLE);
    }, [hide, isBusy]);

    const show = useCallback(
        (target?: HTMLElement | null) => {
            // What is hidden cannot be focused.
            flushSync(() => setIsShown(true));
            wait();
            if (target) focusManager.focus(target);
            else if (
                !layoutManager.mobile &&
                (!document.activeElement ||
                    !focusManager.isCurrentlyFocusable(document.activeElement))
            )
                focusManager.focus(main.current);
        },
        [main, wait]
    );

    useEffect(() => {
        Events.trigger(document, EventType.SHOW_VIDEO_OSD, [isShown]);
    }, [isShown]);

    // Subtitles rise above the controls instead of being drawn across them.
    useLayoutEffect(() => {
        const { classList, style } = document.documentElement;
        const height = foot.current?.offsetHeight ?? 0;
        style.setProperty('--rf-osd-clearance', `${height}px`);
        classList.toggle('videoOsd-shown', isShown);
        return () => classList.remove('videoOsd-shown');
    }, [isShown, foot]);

    useEffect(() => {
        let last: { x: number; y: number } | null = null;
        const onMove = ({
            pointerType,
            screenX: x,
            screenY: y
        }: PointerEvent) => {
            if (pointerType !== 'mouse') return;
            const isFar =
                last &&
                Math.max(Math.abs(x - last.x), Math.abs(y - last.y)) >=
                    LEAST_MOVE;
            if (!last || isFar) last = { x, y };
            if (isFar) show();
        };
        const onPress = () => {
            isPressed.current = true;
        };
        const onRelease = () => {
            isPressed.current = false;
            wait();
        };
        const onKey = () => wait();

        if (!layoutManager.mobile) focusManager.focus(main.current);
        wait();
        document.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('keydown', onKey, PASSIVE);
        for (const name of PRESSES)
            window.addEventListener(name, onPress, PASSIVE);
        for (const name of RELEASES)
            window.addEventListener(name, onRelease, PASSIVE);
        return () => {
            clearTimeout(timer.current);
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('keydown', onKey, PASSIVE);
            for (const name of PRESSES)
                window.removeEventListener(name, onPress, PASSIVE);
            for (const name of RELEASES)
                window.removeEventListener(name, onRelease, PASSIVE);
        };
    }, [main, show, wait]);

    return { isShown, show, hide, isBusy, lastFocused };
}
