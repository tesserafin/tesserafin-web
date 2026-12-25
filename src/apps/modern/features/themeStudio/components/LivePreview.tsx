import React, {
    type FC,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState
} from 'react';

import type { ThemeMode } from 'themes/platform/contract';
import { PREVIEW_CHANGED, type StudioFrame } from 'themes/studioFrame';
import { SelectField } from 'ui/components/Field/SelectField';

import type { ThemeDraft } from '../draftFormat';
import { withoutTransparency } from '../previewTokens';
import { ComponentPicker } from './ComponentPicker';
import { t } from '../words';

/** Somewhere in the application. */
export interface StudioScreen {
    label: string;
    path: string;
}

/** The screens a theme is for. A window has the shape of the room there is for it. */
const DEVICES = {
    desktop: { label: 'Computer', width: 1440, height: 0 },
    mobile: { label: 'Phone', width: 390, height: 844 },
    tv: { label: 'Television', width: 1920, height: 1080 }
};
type Device = keyof typeof DEVICES;

interface LivePreviewProps {
    draft: ThemeDraft;
    /** A value in it cannot be drawn: the last draft that could stays. */
    broken: boolean;
    mode: ThemeMode;
    screens: readonly StudioScreen[];
    reducedMotion: boolean;
    reducedTransparency: boolean;
}

/**
 * The application itself, as the draft draws it: one goes from page to page in it, on the screen one
 * wants. It is given the draft by hand (`studioFrame.ts`), so nothing of it is applied anywhere else.
 */
export const LivePreview: FC<LivePreviewProps> = ({
    draft: edited,
    broken,
    mode,
    screens,
    reducedMotion,
    reducedTransparency
}) => {
    const [draft, setDraft] = useState(edited);
    if (!broken && draft !== edited) setDraft(edited);
    const [device, setDevice] = useState<Device>(() =>
        // The screen one holds is the one to begin with.
        matchMedia('(width <= 60rem)').matches ? 'mobile' : 'desktop'
    );
    const [path, setPath] = useState(screens[0].path);
    const [page, setPage] = useState<Document>();
    const frame = useRef<StudioFrame>(null);
    const room = useRef<HTMLDivElement>(null);
    const { width, height } = DEVICES[device];

    const shown = useMemo(
        () => ({
            draft: reducedTransparency
                ? { ...draft, tokens: withoutTransparency(draft) }
                : draft,
            mode
        }),
        [draft, mode, reducedTransparency]
    );
    // Before the page in the frame has started: it opens in the draft.
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        element.rfPreview = shown;
        element.dispatchEvent(new Event(PREVIEW_CHANGED));
        // biome-ignore lint/correctness/useExhaustiveDependencies: another device is another frame
    }, [shown, device]);

    useEffect(() => {
        page?.documentElement.toggleAttribute(
            'data-rf-reduced-motion',
            reducedMotion || matchMedia('(prefers-reduced-motion)').matches
        );
    }, [page, reducedMotion]);

    useLayoutEffect(() => {
        const element = room.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const watch = new ResizeObserver(() => {
            const { clientWidth, clientHeight } = element;
            const scale = Math.min(
                1,
                clientWidth / width,
                height ? clientHeight / height : 1
            );
            element.style.setProperty('--_scale', String(scale));
            element.style.setProperty(
                '--_height',
                `${height || clientHeight / scale}px`
            );
        });
        watch.observe(element);
        return () => watch.disconnect();
    }, [width, height]);

    const go = (chosen: string) => {
        const screen = screens.find((one) => one.path === chosen);
        if (!screen) return;
        setPath(screen.path);
        if (page?.defaultView) page.defaultView.location.hash = screen.path;
    };

    return (
        <>
            <div className='rf-theme-studio__stage-bar'>
                <SelectField
                    name='studio-device'
                    label={t('Screen')}
                    value={device}
                    options={Object.entries(DEVICES).map(
                        ([value, { label }]) => ({ value, label: t(label) })
                    )}
                    onChange={(value) => {
                        setPage(undefined);
                        setDevice(value as Device);
                    }}
                />
                <SelectField
                    name='studio-page'
                    label={t('Page')}
                    // Where one is, only the frame knows: this only goes somewhere.
                    value=''
                    options={[
                        { value: '', label: t('Go to…') },
                        ...screens.map((screen) => ({
                            value: screen.path,
                            label: screen.label
                        }))
                    ]}
                    onChange={go}
                />
                <ComponentPicker page={page} />
            </div>
            <div ref={room} className='rf-theme-studio__stage'>
                {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: a document that has loaded is no gesture. */}
                <iframe
                    key={device}
                    ref={frame}
                    title={t('Theme preview')}
                    data-testid='theme-studio-preview'
                    data-rf-studio={device}
                    // A browser refuses a page inside itself, unless its address says something else.
                    src={`${window.location.pathname}?studio#${path}`}
                    style={{ width }}
                    onLoad={({ currentTarget }) =>
                        setPage(currentTarget.contentDocument ?? undefined)
                    }
                />
            </div>
        </>
    );
};
