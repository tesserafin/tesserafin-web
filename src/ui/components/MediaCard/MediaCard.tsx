import React, {
    type FC,
    type MouseEvent,
    type ReactNode,
    useState
} from 'react';

import { usePresentation } from '../../presentation/PresentationContext';
import { Badge } from '../Badge/Badge';
import { Icon } from '../Icon/Icon';
import { Progress } from '../Progress/Progress';

import './MediaCard.scss';

import type { Presentation, ShelfRecipe } from 'themes/platform/contract';

export type MediaCardImageAspect = 'poster' | 'backdrop' | 'square';

/** A button laid over the artwork (play, mark watched, favourite, more…). Callers translate `label`. */
export interface MediaCardAction {
    /** Stable key, also exposed as `data-action`. */
    id: string;
    label: string;
    icon: ReactNode;
    onClick: (event: MouseEvent<HTMLButtonElement>) => void;
    /** A toggle's current state (`aria-pressed`); omit for a plain command. */
    pressed?: boolean;
    /** Drawn large in the centre of the artwork rather than in the corner row. */
    primary?: boolean;
}

/** Selection mode: the whole card toggles its selection instead of opening the item. */
export interface MediaCardSelection {
    selected: boolean;
    onToggle: () => void;
}

/** A secondary destination named on the card, e.g. an episode's series or a song's artists. */
export interface MediaCardLink {
    label: string;
    href: string;
}

export interface MediaCardProps {
    title: string;
    subtitle?: string;
    imageUrl?: string;
    imageAspect: MediaCardImageAspect;
    /** The artwork's outline. `theme`, the default, is the one every card has. */
    shape?: ShelfRecipe['shape'];
    /** 0-100; renders a progress bar over the image (e.g. "continue watching") when set. */
    progressPercent?: number;
    /** Marks the item as watched, with a check over the image. */
    played?: boolean;
    /** Accessible name of the watched mark; callers translate (`src/ui` imports no `globalize`). */
    playedLabel?: string;
    /** Renders the card as an `<a>` when set; takes precedence over `onClick`. */
    href?: string;
    onClick?: (event: MouseEvent<HTMLElement>) => void;
    /**
     * Lines the title may take before it is cut; 2 where the title is what tells results apart.
     * Omitted, the theme's `presentation.mediaCard.titleLines` applies (THEME-A1): a call site that
     * states a value is making a statement about its own content, and keeps it.
     */
    titleLines?: 1 | 2 | 3;
    /** Unwatched children (a series' episodes); drawn instead of the watched mark when above 0. */
    unplayedCount?: number;
    /** Accessible name of the unwatched count; callers translate. */
    unplayedLabel?: string;
    /** Set while the surrounding list is selecting several items. */
    selection?: MediaCardSelection;
    /** Links to other destinations, on a line of their own under `subtitle`, joined by " / ". */
    subtitleLinks?: MediaCardLink[];
    actions?: MediaCardAction[];
    /** What pressing the artwork does when it is not to open `href`: the title still does that. */
    imageAction?: Pick<MediaCardAction, 'label' | 'onClick'>;
    onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
    /** Shown in place of the image when `imageUrl` is absent or does not load; the title when omitted. */
    placeholderIcon?: ReactNode;
    className?: string;
}

/**
 * What the theme chose for a card, as attributes for its style sheet to read. The place of a card that
 * is on its way (`LoadingState`) has them too, and so its size.
 */
export const cardLook = (
    { mediaCard }: Presentation,
    imageAspect: MediaCardImageAspect,
    shape: ShelfRecipe['shape'] = 'theme'
) => {
    const wideTitle = imageAspect === 'poster' ? 'below' : 'overlay';
    return {
        'data-rf-shape': shape === 'theme' ? mediaCard.shape : shape,
        'data-rf-hover': mediaCard.hoverEffect,
        'data-rf-title-placement':
            mediaCard.titlePlacement === 'wide'
                ? wideTitle
                : mediaCard.titlePlacement,
        'data-rf-corners': mediaCard.corners,
        'data-rf-shadow': mediaCard.shadow,
        'data-rf-border': mediaCard.border,
        'data-rf-progress-place': mediaCard.progress,
        'data-rf-badges': mediaCard.badges
    };
};

/**
 * Presentational media card (RFC-0005 §6 `MediaCard`), deliberately decoupled from Jellyfin's
 * `BaseItemDto`/legacy `ItemDto` — the DTO-to-props adaptation belongs to the consuming route
 * (RFC-0005 §11 W13.6, WP4), not to the design system. Public slot: `data-rf-slot="media-card"`.
 */
export const MediaCard: FC<MediaCardProps> = ({
    title,
    subtitle,
    imageUrl,
    imageAspect,
    shape = 'theme',
    progressPercent,
    played,
    playedLabel = 'Watched',
    href,
    onClick,
    titleLines,
    unplayedCount,
    unplayedLabel,
    selection,
    subtitleLinks,
    actions,
    imageAction,
    onContextMenu,
    placeholderIcon,
    className
}) => {
    // Presentation choices come from the active theme (RFC-0007 §4.6). `imageAspect` deliberately
    // stays a required PROP rather than a theme value: it is a statement about the artwork this
    // particular card holds, and a theme that could override it would crop posters into backdrops.
    // `presentation.mediaCard.imageAspect` is the DEFAULT a consuming route may read; it is not
    // applied here behind the caller's back.
    const presentation = usePresentation();
    // By address: another picture in the same card gets its own chance.
    const [failedUrl, setFailedUrl] = useState<string>();
    const titleLineCount = titleLines ?? presentation.mediaCard.titleLines;
    const classes = [
        'rf-media-card',
        `rf-media-card--${imageAspect}`,
        titleLineCount > 1 && `rf-media-card--title-${titleLineCount}`,
        className
    ]
        .filter(Boolean)
        .join(' ');

    const presentationAttrs = cardLook(presentation, imageAspect, shape);

    const imageContent = (
        <>
            {imageUrl && imageUrl !== failedUrl ? (
                // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a picture that does not load is no gesture.
                <img
                    className='rf-media-card__image'
                    src={imageUrl}
                    alt=''
                    onError={() => setFailedUrl(imageUrl)}
                />
            ) : (
                // The title by default (THEME-PRESENTATION-1): a season or series with no artwork
                // was a blank tile until its caption was read. Hidden: the caption names it.
                <span className='rf-media-card__placeholder' aria-hidden='true'>
                    {placeholderIcon ?? (
                        <span className='rf-media-card__placeholder-title'>
                            {title}
                        </span>
                    )}
                </span>
            )}
            {typeof progressPercent === 'number' &&
                presentation.mediaCard.progress !== 'none' && (
                    <Progress
                        className='rf-media-card__progress'
                        label={title}
                        value={progressPercent}
                    />
                )}
            {!!unplayedCount && (
                <Badge
                    className='rf-media-card__badge'
                    tone='main'
                    role='img'
                    aria-label={unplayedLabel ?? String(unplayedCount)}
                >
                    {unplayedCount > 99 ? '99+' : unplayedCount}
                </Badge>
            )}
            {played && !unplayedCount && (
                <Badge
                    className='rf-media-card__badge'
                    tone='main'
                    role='img'
                    aria-label={playedLabel}
                >
                    <Icon name='check' />
                </Badge>
            )}
        </>
    );
    const image = (
        <span className='rf-media-card__image-wrap'>{imageContent}</span>
    );

    const text = (
        <span className='rf-media-card__text'>
            <span className='rf-media-card__title'>{title}</span>
            {subtitle && (
                <span className='rf-media-card__subtitle'>{subtitle}</span>
            )}
        </span>
    );

    /*
     * Selection mode: one toggle button, nothing else interactive. Activating the card adds or
     * removes it, as the old multi-select did; links and actions come back when selection ends.
     */
    if (selection) {
        const lines = [
            subtitle,
            subtitleLinks?.map((link) => link.label).join(' / ')
        ].filter(Boolean);
        return (
            <button
                type='button'
                className={`${classes} rf-media-card--selectable`}
                data-rf-slot='media-card'
                {...presentationAttrs}
                aria-pressed={selection.selected}
                onClick={selection.onToggle}
            >
                <span className='rf-media-card__image-wrap'>
                    {imageContent}
                    <span className='rf-media-card__check' aria-hidden='true'>
                        {selection.selected && <Icon name='check' />}
                    </span>
                </span>
                <span className='rf-media-card__text'>
                    <span className='rf-media-card__title'>{title}</span>
                    {lines.map((line) => (
                        <span key={line} className='rf-media-card__subtitle'>
                            {line}
                        </span>
                    ))}
                </span>
            </button>
        );
    }

    /*
     * Composite card: a card that holds other controls cannot BE a link, since nothing interactive
     * may nest inside an `<a>`. The artwork and the title are then two links to `href` — the
     * artwork one out of the tab order and hidden from assistive technology, so the card is still
     * one stop and one name — and the actions and subtitle links sit beside them.
     * With an `imageAction` the artwork is a button of its own.
     */
    if (actions?.length || subtitleLinks?.length || imageAction) {
        return (
            <div
                className={`${classes} rf-media-card--composite`}
                data-rf-slot='media-card'
                {...presentationAttrs}
            >
                {imageAction ? (
                    <button
                        type='button'
                        className='rf-media-card__image-wrap rf-media-card__image-button'
                        aria-label={imageAction.label}
                        title={imageAction.label}
                        onClick={imageAction.onClick}
                        onContextMenu={onContextMenu}
                    >
                        {imageContent}
                        <span
                            className='rf-media-card__play'
                            aria-hidden='true'
                        >
                            <Icon name='play_arrow' />
                        </span>
                    </button>
                ) : (
                    <a
                        className='rf-media-card__image-wrap'
                        href={href}
                        onClick={onClick}
                        onContextMenu={onContextMenu}
                        tabIndex={-1}
                        aria-hidden='true'
                    >
                        {imageContent}
                    </a>
                )}
                <span className='rf-media-card__text'>
                    <a
                        className='rf-media-card__title rf-media-card__link'
                        href={href}
                        onClick={onClick}
                        onContextMenu={onContextMenu}
                    >
                        {title}
                    </a>
                    {subtitle && (
                        <span className='rf-media-card__subtitle'>
                            {subtitle}
                        </span>
                    )}
                    {!!subtitleLinks?.length && (
                        <span className='rf-media-card__subtitle'>
                            {subtitleLinks.map((link, index) => (
                                <React.Fragment key={link.href}>
                                    {index > 0 && ' / '}
                                    <a
                                        className='rf-media-card__sublink'
                                        href={link.href}
                                    >
                                        {link.label}
                                    </a>
                                </React.Fragment>
                            ))}
                        </span>
                    )}
                </span>
                {!!actions?.length && (
                    <span className='rf-media-card__actions'>
                        {actions.map((action) => (
                            <button
                                key={action.id}
                                type='button'
                                className='rf-media-card__action'
                                data-rf-slot='icon-button'
                                data-rf-button={
                                    action.primary ? 'main' : undefined
                                }
                                data-action={action.id}
                                aria-label={action.label}
                                title={action.label}
                                aria-pressed={action.pressed}
                                onClick={action.onClick}
                            >
                                {action.icon}
                            </button>
                        ))}
                    </span>
                )}
            </div>
        );
    }

    if (href) {
        return (
            <a
                className={classes}
                data-rf-slot='media-card'
                {...presentationAttrs}
                href={href}
                onClick={onClick}
                onContextMenu={onContextMenu}
            >
                {image}
                {text}
            </a>
        );
    }

    if (onClick) {
        return (
            <button
                type='button'
                className={classes}
                data-rf-slot='media-card'
                {...presentationAttrs}
                onClick={onClick}
            >
                {image}
                {text}
            </button>
        );
    }

    return (
        <div
            className={classes}
            data-rf-slot='media-card'
            {...presentationAttrs}
        >
            {image}
            {text}
        </div>
    );
};

export default MediaCard;
