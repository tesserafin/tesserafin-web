/**
 * Public entry point of the `src/ui` design system (RFC-0005 §6). Only re-exports what is meant to
 * be a stable, cross-route API — components and their prop types, never MUI internals.
 */

export type { ActionTileProps } from './components/ActionTile/ActionTile';
export { ActionTile } from './components/ActionTile/ActionTile';
export type { PresentationProviderProps } from './presentation/PresentationContext';
export {
    PresentationProvider,
    usePresentation,
    useThemeText
} from './presentation/PresentationContext';
export type { EmptyStateProps } from './components/states/EmptyState';
export { EmptyState } from './components/states/EmptyState';
export type { ErrorStateProps } from './components/states/ErrorState';
export { ErrorState } from './components/states/ErrorState';
export type {
    ComingCards,
    LoadingStateProps,
    LoadingStateVariant
} from './components/states/LoadingState';
export { LoadingState } from './components/states/LoadingState';
export type { AmbientProps } from './components/Ambient/Ambient';
export { Ambient } from './components/Ambient/Ambient';
export type { FilterDrawerProps } from './components/FilterDrawer/FilterDrawer';
export { FilterDrawer } from './components/FilterDrawer/FilterDrawer';
export type {
    MediaCardAction,
    MediaCardImageAspect,
    MediaCardLink,
    MediaCardProps,
    MediaCardSelection
} from './components/MediaCard/MediaCard';
export { MediaCard } from './components/MediaCard/MediaCard';
export type { MediaGridProps } from './components/MediaGrid/MediaGrid';
export { MediaGrid } from './components/MediaGrid/MediaGrid';
export type {
    MediaListProps,
    MediaRowProps
} from './components/MediaList/MediaList';
export { MediaList, MediaRow } from './components/MediaList/MediaList';
export type {
    MediaShelfDensity,
    MediaShelfProps
} from './components/MediaShelf/MediaShelf';
export { MediaShelf } from './components/MediaShelf/MediaShelf';
export type { PaginationProps } from './components/Pagination/Pagination';
export { Pagination } from './components/Pagination/Pagination';
export type {
    SelectFieldProps,
    SelectOption
} from './components/Field/SelectField';
export { SelectField } from './components/Field/SelectField';
export type {
    SurfaceProps,
    SurfaceVariant
} from './components/Surface/Surface';
export { Surface } from './components/Surface/Surface';
export type { TabItem, TabsProps } from './components/Tabs/Tabs';
export { Tabs } from './components/Tabs/Tabs';
export type { TabPanelProps } from './components/Tabs/TabPanel';
export { TabPanel } from './components/Tabs/TabPanel';
export type { TitleProps } from './components/Title/Title';
export { Title } from './components/Title/Title';
