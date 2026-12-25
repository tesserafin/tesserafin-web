import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, {
    Activity,
    createContext,
    useContext,
    useRef,
    useState,
    type ReactNode
} from 'react';
import { flushSync } from 'react-dom';

import { Tabs } from 'ui';
import Button from 'ui/components/Button/Button';

import { SECTIONS } from '../sections';
import { t } from '../words';

function reveal(node: HTMLElement) {
    node.focus({ preventScroll: true });
    node.scrollIntoView?.({ block: 'start' });
}

/** The parts of the form, each under its tab. */
export const PARTS = {
    essentials: 'Essentials',
    colours: 'Colours',
    measures: 'Measures',
    components: 'Components',
    pages: 'Pages',
    files: 'Assets',
    theme: 'File'
};
export type Part = keyof typeof PARTS;

interface Inspector {
    part: Part;
    show: (part: Part) => void;
    selected?: string;
    edit: (section: string) => void;
    back: () => void;
    picker: React.RefObject<HTMLButtonElement | null>;
}

const InspectorContext = createContext<Inspector | null>(null);

export function StudioLayout({ children }: { children: ReactNode }) {
    const layout = useRef<HTMLDivElement>(null);
    const picker = useRef<HTMLButtonElement>(null);
    const [selected, setSelected] = useState<string>();
    const [part, setPart] = useState<Part>('essentials');
    const show = (next: Part) => {
        setSelected(undefined);
        setPart(next);
    };
    const edit = (section: string) => {
        // The part is on the page before its heading can take the focus.
        flushSync(() =>
            setPart(section.startsWith('page.') ? 'pages' : 'components')
        );
        const heading = layout.current?.querySelector<HTMLElement>(
            `[data-studio-settings="${section}"]`
        );
        if (!heading) return;
        setSelected(section);
        reveal(heading);
    };
    const back = () => {
        setSelected(undefined);
        if (picker.current) reveal(picker.current);
    };

    return (
        <InspectorContext.Provider
            value={{ part, show, selected, edit, back, picker }}
        >
            <div className='rf-theme-studio__layout' ref={layout}>
                {children}
            </div>
        </InspectorContext.Provider>
    );
}

export const useInspector = () => useContext(InspectorContext)!;

export function SettingsTitle({ section }: { section: string }) {
    const inspector = useContext(InspectorContext);
    return (
        <Stack
            direction='row'
            sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
        >
            <Typography
                variant='h3'
                component='h3'
                tabIndex={-1}
                data-studio-settings={section}
            >
                {t(SECTIONS.get(section)?.label ?? '')}
            </Typography>
            {inspector?.selected === section && (
                <Button onClick={inspector.back}>{t('Back to preview')}</Button>
            )}
        </Stack>
    );
}

const PART_IDS = Object.keys(PARTS) as Part[];
const tabId = (part: Part) => `studio-tab-${part}`;
const panelId = (part: Part) => `studio-part-${part}`;

export function StudioTabs() {
    const { part, show } = useInspector();
    return (
        <Tabs
            aria-label={t('Parts of the theme')}
            className='rf-theme-studio__tabs'
            items={PART_IDS.map((id) => ({
                id: tabId(id),
                label: t(PARTS[id]),
                panelId: panelId(id)
            }))}
            value={PART_IDS.indexOf(part)}
            onChange={(index) => show(PART_IDS[index])}
        />
    );
}

/** One part of the form. The others keep what was opened in them, and wait. */
export function StudioPart({
    part,
    children
}: {
    part: Part;
    children: ReactNode;
}) {
    const isShown = useInspector().part === part;
    return (
        <Activity mode={isShown ? 'visible' : 'hidden'}>
            <div
                role='tabpanel'
                id={panelId(part)}
                aria-labelledby={tabId(part)}
                className='rf-theme-studio__part'
            >
                {children}
            </div>
        </Activity>
    );
}
