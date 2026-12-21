import Button from '@mui/material/Button';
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

import type { PreviewSurface } from './PreviewCanvas';

// Only Studio-owned markup and published component slots. The nearest match wins
// so a card inside a grid opens card settings, while the gap opens grid settings.
const targets = {
    Header: '[data-rf-preview-header]',
    Navigation: '.rf-studio-preview__nav, [data-rf-slot="tabs"]',
    'Media cards': '[data-rf-slot="media-card"]',
    'Section titles': '.rf-section-title',
    Grids: '[data-rf-slot="media-grid"]',
    Surfaces: '.rf-studio-preview__hero',
    'Home composition': '.rf-studio-preview__home',
    'Library composition': '[data-rf-library-layout]',
    'Item Details composition': '.rf-studio-preview__detail',
    // Not drawn in the preview: reachable from the settings list only.
    'Sign-in page': '[data-rf-preview-login]'
};
type Group = keyof typeof targets;
const groups = Object.keys(targets) as Group[];
const composition: Record<PreviewSurface, Group> = {
    home: 'Home composition',
    library: 'Library composition',
    itemDetails: 'Item Details composition'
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
    selected?: Group;
    edit: (group: Group) => void;
    back: () => void;
    picker: React.RefObject<HTMLButtonElement>;
}

const InspectorContext = createContext<Inspector | null>(null);

export function StudioLayout({ children }: { children: ReactNode }) {
    const layout = useRef<HTMLDivElement>(null);
    const picker = useRef<HTMLButtonElement>(null);
    const [selected, setSelected] = useState<Group>();
    const edit = (group: Group) => {
        const heading = layout.current?.querySelector<HTMLElement>(
            `[data-studio-settings="${group}"]`
        );
        if (!heading) return;
        setSelected(group);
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

export function SettingsTitle({ title }: { title: Group }) {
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
                data-studio-settings={title}
            >
                {title}
            </Typography>
            {inspector?.selected === title && (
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
    const open = (group: Group) => {
        setPicking(false);
        inspector.edit(group);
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
                    aria-label='Go to settings'
                    value=''
                    onChange={(event) => open(event.target.value as Group)}
                >
                    <option disabled value=''>
                        Go to settings…
                    </option>
                    {groups
                        .filter(
                            (group) =>
                                !group.endsWith(' composition') ||
                                group === composition[surface]
                        )
                        .map((group) => (
                            <option key={group}>{group}</option>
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
                              const group = groups.find((key) =>
                                  node?.matches(targets[key])
                              );
                              if (group) open(group);
                          }
                        : undefined
                }
            >
                {children}
            </div>
        </Stack>
    );
}
