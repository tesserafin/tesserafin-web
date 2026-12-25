import React, { type FC, type ReactNode } from 'react';

import { Badge } from '../Badge/Badge';
import { Progress } from '../Progress/Progress';
import { Icon, type IconName } from 'ui/components/Icon/Icon';

export interface MediaRowProps {
    title: string;
    /** A sign, where there is no place to say. */
    icon?: IconName;
    /** Its place in the album or the season. */
    number?: number;
    subtitle?: string;
    /** A few lines about it. */
    text?: string;
    imageUrl?: string;
    /** Leaves room for an image, even for a row without one. */
    imageAspect?: 'square' | 'backdrop';
    /** What stands at the end: a duration. */
    meta?: string;
    /** 0-100, while it is part-watched. */
    progressPercent?: number;
    progressLabel?: string;
    played?: boolean;
    playedLabel?: string;
    /** It is what plays now, or what waits. */
    current?: 'playing' | 'paused';
    /** Where the row goes; without it, `onSelect` is what it does, and `selectLabel` says so. */
    href?: string;
    onSelect?: () => void;
    selectLabel?: string;
    /** Controls about this row alone. */
    actions?: ReactNode;
}

/** One line of a `MediaList`. The whole of it answers, its own controls aside. */
export const MediaRow: FC<MediaRowProps> = ({
    title,
    icon,
    number,
    subtitle,
    text,
    imageUrl,
    imageAspect,
    meta,
    progressPercent,
    progressLabel = title,
    played,
    playedLabel,
    current,
    href,
    onSelect,
    selectLabel,
    actions
}) => {
    const words = <span className='rf-media-row__title'>{title}</span>;
    return (
        <li
            data-rf-slot='media-row'
            data-rf-current={current}
            data-rf-played={played ? '' : undefined}
        >
            <span
                className='rf-media-row__lead'
                data-rf-slot='media-row-number'
                aria-hidden
            >
                {icon && <Icon name={icon} />}
                {current && (
                    <span className='rf-media-row__bars'>
                        <i />
                        <i />
                        <i />
                    </span>
                )}
                {!current && !icon && (
                    <span className='rf-media-row__number'>{number}</span>
                )}
                {!href && !icon && (
                    <Icon name='play_arrow' className='rf-media-row__play' />
                )}
            </span>
            {imageAspect && (
                <span
                    className='rf-media-row__image'
                    data-rf-aspect={imageAspect}
                >
                    {imageUrl && <img src={imageUrl} alt='' loading='lazy' />}
                    {progressPercent !== undefined && (
                        <Progress
                            label={progressLabel}
                            value={progressPercent}
                        />
                    )}
                </span>
            )}
            <div className='rf-media-row__words'>
                {href ? (
                    <a className='rf-media-row__link' href={href}>
                        {words}
                    </a>
                ) : (
                    <button
                        type='button'
                        className='rf-media-row__link'
                        aria-label={selectLabel}
                        aria-current={current ? 'true' : undefined}
                        onClick={onSelect}
                    >
                        {words}
                    </button>
                )}
                {subtitle && (
                    <span className='rf-media-row__subtitle'>{subtitle}</span>
                )}
                {text && <p className='rf-media-row__text'>{text}</p>}
            </div>
            {played && playedLabel && (
                <Badge
                    className='rf-media-row__played'
                    role='img'
                    aria-label={playedLabel}
                >
                    ✓
                </Badge>
            )}
            {meta && <span className='rf-media-row__meta'>{meta}</span>}
            {actions && (
                <span className='rf-media-row__actions'>{actions}</span>
            )}
        </li>
    );
};

export interface MediaListProps {
    label?: string;
    children: ReactNode;
}

/** What is read in order: tracks, episodes, a playlist. A theme draws it with `presentation.list`. */
export const MediaList: FC<MediaListProps> = ({ label, children }) => (
    <ol data-rf-slot='media-list' aria-label={label}>
        {children}
    </ol>
);

export default MediaList;
