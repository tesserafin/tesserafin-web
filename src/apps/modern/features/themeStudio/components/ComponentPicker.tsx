import Button from 'ui/components/Button/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode
} from 'react';

import { SECTIONS } from '../sections';
import type { PreviewSurface } from './PreviewCanvas';

// What opens which part of the form. The nearest match wins, so a card inside a grid opens the
// cards' settings, while the gap opens the grid's.
const targets: Record<string, string> = {
    header: '[data-rf-preview-header]',
    navigation: '[data-rf-slot="nav"]',
    tabs: '[data-rf-slot="tabs"]',
    mediaCard: '[data-rf-slot="media-card"]',
    title: '[data-rf-slot="title"]',
    grid: '[data-rf-slot="media-grid"]',
    surface: '.rf-studio-preview__hero',
    'page.home': '.rf-studio-preview__home',
    'page.library': '[data-rf-library-layout]',
    'page.itemDetails': '.rf-studio-preview__detail',
    'page.login': '[data-rf-preview-login]'
};
const selector = Object.values(targets).join(', ');
function targetOf(node: EventTarget | null) {
    return node instanceof Element ? node.closest<HTMLElement>(selector) : null;
}

function reveal(node: HTMLElement) {
    node.focus({ preventScroll: true });
    node.scrollIntoView?.({ block: 'start' });
}

interface Inspector {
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
    const edit = (section: string) => {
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
        <InspectorContext.Provider value={{ selected, edit, back, picker }}>
            <div className='rf-theme-studio__layout' ref={layout}>
                {children}
            </div>
        </InspectorContext.Provider>
    );
}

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
                {SECTIONS.get(section)?.label}
            </Typography>
            {inspector?.selected === section && (
                <Button onClick={inspector.back}>Back to preview</Button>
            )}
        </Stack>
    );
}

export function ComponentPicker({
    children,
    surface
}: {
    children: ReactNode;
    surface: PreviewSurface;
}) {
    const inspector = useContext(InspectorContext);
    const [picking, setPicking] = useState(false);
    const hovered = useRef<HTMLElement | null>(null);
    const highlight = (node: HTMLElement | null) => {
        if (hovered.current === node) return;
        hovered.current?.removeAttribute('data-studio-highlight');
        hovered.current = node;
        node?.setAttribute('data-studio-highlight', '');
    };
    useEffect(() => {
        if (!picking) return;
        const cancel = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setPicking(false);
                inspector?.picker.current?.focus();
            }
        };
        window.addEventListener('keydown', cancel);
        return () => {
            window.removeEventListener('keydown', cancel);
            hovered.current?.removeAttribute('data-studio-highlight');
            hovered.current = null;
        };
    }, [picking, inspector?.picker]);

    if (!inspector) return children;
    const open = (section: string) => {
        setPicking(false);
        inspector.edit(section);
    };
    return (
        <Stack spacing={1}>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1 }}>
                <Button
                    ref={inspector.picker}
                    variant={picking ? 'contained' : 'outlined'}
                    aria-pressed={picking}
                    onClick={() => setPicking(!picking)}
                >
                    {picking ? 'Cancel selection' : 'Pick component'}
                </Button>
                <select
                    className='rf-theme-studio__jump'
                    data-rf-slot='field'
                    aria-label='Go to settings'
                    value=''
                    onChange={(event) => open(event.target.value)}
                >
                    <option disabled value=''>
                        Go to settings…
                    </option>
                    {[...SECTIONS]
                        .filter(
                            ([section]) =>
                                !section.startsWith('page.') ||
                                section === `page.${surface}`
                        )
                        .map(([section, { label }]) => (
                            <option key={section} value={section}>
                                {label}
                            </option>
                        ))}
                </select>
            </Stack>
            {picking && (
                <Typography role='status' variant='body2'>
                    Select a component in the preview to edit its settings.
                    Press Escape to cancel.
                </Typography>
            )}
            <div
                className={picking ? 'rf-theme-studio__picking' : undefined}
                onPointerOver={
                    picking
                        ? (event) => highlight(targetOf(event.target))
                        : undefined
                }
                onPointerLeave={() => highlight(null)}
                onClickCapture={
                    picking
                        ? (event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              const node = targetOf(event.target);
                              const section = Object.keys(targets).find((key) =>
                                  node?.matches(targets[key])
                              );
                              if (section) open(section);
                          }
                        : undefined
                }
            >
                {children}
            </div>
        </Stack>
    );
}
