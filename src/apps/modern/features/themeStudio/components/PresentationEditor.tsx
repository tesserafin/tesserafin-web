import Button from 'ui/components/Button/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { attributeOf } from 'themes/platform/attributes';
import type { ThemePresentation } from 'themes/platform/contract';
import { resolvePresentation } from 'themes/platform/resolvePresentation';
import {
    valuesOf,
    type Choice,
    type Group,
    type Order
} from 'themes/platform/vocabulary';

import { SECTIONS } from '../sections';
import { SettingsTitle } from './ComponentPicker';

type Path = readonly string[];
type Tree = Record<string, unknown>;

interface FieldProps<F> {
    field: F;
    path: Path;
    /** What the draft says, or the default. */
    read: (path: Path) => unknown;
    write: (path: Path, value: unknown) => void;
}

const get = (tree: unknown, path: Path): unknown =>
    path.reduce((node, key) => (node as Tree | undefined)?.[key], tree);

const set = (tree: unknown, [key, ...rest]: Path, value: unknown): Tree => ({
    ...(tree as Tree | undefined),
    [key]: rest.length
        ? set((tree as Tree | undefined)?.[key], rest, value)
        : value
});

export interface PresentationEditorProps {
    presentation: ThemePresentation;
    onChange: (presentation: ThemePresentation) => void;
}

/** The form of everything a theme can choose, read from the vocabulary. */
export const PresentationEditor: FC<PresentationEditorProps> = ({
    presentation,
    onChange
}) => {
    const complete = resolvePresentation({ presentation });

    return (
        <Stack spacing={3} data-testid='theme-studio-presentation-editor'>
            {[...SECTIONS].map(([id, group]) => (
                <Stack
                    key={id}
                    spacing={2}
                    data-testid={`theme-studio-${attributeOf(id.split('.'))}`}
                >
                    <SettingsTitle section={id} />
                    <GroupFields
                        field={group}
                        path={id.split('.')}
                        read={(path) => get(complete, path)}
                        write={(path, value) =>
                            onChange(set(presentation, path, value))
                        }
                    />
                </Stack>
            ))}
        </Stack>
    );
};

const GroupFields: FC<FieldProps<Group>> = ({ field, path, ...draft }) => (
    <>
        {Object.entries(field.fields).map(([key, child]) => {
            const at = [...path, key];
            switch (child.type) {
                case 'choice':
                    return (
                        <ChoiceField
                            key={key}
                            field={child}
                            path={at}
                            {...draft}
                        />
                    );
                case 'order':
                    return (
                        <OrderField
                            key={key}
                            field={child}
                            path={at}
                            {...draft}
                        />
                    );
                default:
                    return (
                        <fieldset key={key} className='rf-theme-studio__group'>
                            <legend>{child.label}</legend>
                            <Stack spacing={2}>
                                <GroupFields
                                    field={child}
                                    path={at}
                                    {...draft}
                                />
                            </Stack>
                        </fieldset>
                    );
            }
        })}
        {field.help && (
            <Typography variant='body2' sx={{ color: 'text.secondary' }}>
                {field.help}
            </Typography>
        )}
    </>
);

const ChoiceField: FC<FieldProps<Choice>> = ({ field, path, read, write }) => {
    const id = `presentation-${attributeOf(path)}`;
    const helpId = field.help && `${id}-help`;

    return (
        <FormControl fullWidth size='small'>
            <InputLabel id={id}>{field.label}</InputLabel>
            <Select
                labelId={id}
                label={field.label}
                aria-describedby={helpId}
                value={read(path)}
                onChange={(event) => write(path, event.target.value)}
            >
                {valuesOf(field).map((value) => (
                    <MenuItem key={value} value={value}>
                        {field.options[value]}
                    </MenuItem>
                ))}
            </Select>
            {field.help && (
                <FormHelperText id={helpId}>{field.help}</FormHelperText>
            )}
        </FormControl>
    );
};

/** What is shown, in which order. Buttons rather than dragging: a remote and a keyboard can press them. */
const OrderField: FC<FieldProps<Order>> = ({ field, path, read, write }) => {
    const shown = read(path) as string[];
    const hidden = Object.keys(field.options).filter(
        (value) => !shown.includes(value)
    );
    const move = (from: number, to: number) => {
        const next = [...shown];
        next.splice(to, 0, ...next.splice(from, 1));
        write(path, next);
    };

    return (
        <ul className='rf-theme-studio__order' aria-label={field.label}>
            {[...shown, ...hidden].map((value) => {
                const label = field.options[value] ?? value;
                const index = shown.indexOf(value);
                return (
                    <li key={value}>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={index >= 0}
                                    // A page always shows something.
                                    disabled={index >= 0 && shown.length === 1}
                                    onChange={() =>
                                        write(
                                            path,
                                            index < 0
                                                ? [...shown, value]
                                                : shown.filter(
                                                      (it) => it !== value
                                                  )
                                        )
                                    }
                                />
                            }
                            label={label}
                        />
                        <Button
                            size='small'
                            disabled={index <= 0}
                            onClick={() => move(index, index - 1)}
                        >
                            {`Move ${label} up`}
                        </Button>
                        <Button
                            size='small'
                            disabled={index < 0 || index === shown.length - 1}
                            onClick={() => move(index, index + 1)}
                        >
                            {`Move ${label} down`}
                        </Button>
                    </li>
                );
            })}
        </ul>
    );
};
