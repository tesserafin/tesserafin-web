import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useMemo } from 'react';

import {
    explainTokenValue,
    NUMERIC_TOKEN_KINDS
} from 'themes/platform/validateTokens';
import type { TesserafinTokens } from 'ui/tokens/types';

import { toTokenFields, type TokenField } from '../tokenModel';
import { t } from '../words';

export interface TokenEditorProps {
    tokens: TesserafinTokens;
    /** The colours, or everything else. */
    part: 'colours' | 'measures';
    /** The group that is open at first. */
    open?: string;
    onChange: (path: string, value: string | number) => void;
}

/**
 * Edits every token family, generated from the token document rather than hand-listed.
 *
 * A hand-written form would be a second, silent definition of "which tokens exist": add a token to
 * `tokens.schema.json` and the theme would carry it while the editor pretended it did not. Deriving
 * the fields means the editor is complete by construction — which is also why there is no "advanced
 * / raw JSON" escape hatch here. There is nothing it could reach that the fields do not.
 *
 * Validation is per field and explains the constraint, because "invalid" on its own tells an author
 * nothing: a length needs a unit, a duration needs ms or s, a colour needs a recognised notation.
 * The message names which.
 */
export const TokenEditor: FC<TokenEditorProps> = ({
    tokens,
    part,
    open,
    onChange
}) => {
    const groups = useMemo(() => {
        const byGroup = new Map<string, TokenField[]>();
        for (const field of toTokenFields(tokens)) {
            if (field.path.startsWith('color.') !== (part === 'colours'))
                continue;
            const bucket = byGroup.get(field.group) ?? [];
            bucket.push(field);
            byGroup.set(field.group, bucket);
        }
        return [...byGroup.entries()];
    }, [tokens, part]);

    return (
        <Stack spacing={1} data-testid={`theme-studio-token-editor-${part}`}>
            {groups.map(([group, fields]) => {
                const invalidCount = fields.filter(
                    (field) =>
                        explainTokenValue(field.kind, field.value) !== null
                ).length;

                return (
                    <Accordion
                        key={group}
                        defaultExpanded={group === open}
                        slotProps={{ transition: { unmountOnExit: true } }}
                    >
                        <AccordionSummary>
                            <Typography component='span'>
                                {t(group)}
                                {invalidCount > 0 &&
                                    ` — ${t('{count} invalid', { count: invalidCount })}`}
                            </Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Stack spacing={2}>
                                {fields.map((field) => (
                                    <TokenInput
                                        key={field.path}
                                        field={field}
                                        onChange={onChange}
                                    />
                                ))}
                            </Stack>
                        </AccordionDetails>
                    </Accordion>
                );
            })}
        </Stack>
    );
};

const RGBA =
    /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/;

/** A colour without its transparency, for the browser's own picker. */
export const toHex = (colour: string): string => {
    if (/^#[\da-f]{6}$/i.test(colour)) return colour;
    if (/^#[\da-f]{3}$/i.test(colour))
        return colour.replace(/[\da-f]/gi, '$&$&');
    const channels = RGBA.exec(colour)?.slice(1, 4);
    return `#${(channels ?? ['0', '0', '0'])
        .map((channel) => Number(channel).toString(16).padStart(2, '0'))
        .join('')}`;
};

/** Another colour, as transparent as the one before. */
export const withHex = (colour: string, hex: string): string => {
    const alpha = RGBA.exec(colour)?.[4];
    if (!alpha) return hex;
    const channels = [1, 3, 5].map((at) =>
        Number.parseInt(hex.slice(at, at + 2), 16)
    );
    return `rgba(${channels.join(', ')}, ${alpha})`;
};

interface TokenInputProps {
    field: TokenField;
    onChange: (path: string, value: string | number) => void;
}

export const TokenInput: FC<TokenInputProps> = ({ field, onChange }) => {
    const error = explainTokenValue(field.kind, field.value);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const raw = event.target.value;
        // An out-of-range or non-numeric number is kept as typed rather than coerced, so the field
        // can explain the constraint instead of silently substituting a value nobody asked for.
        const next =
            NUMERIC_TOKEN_KINDS.has(field.kind) &&
            raw.trim() !== '' &&
            !Number.isNaN(Number(raw))
                ? Number(raw)
                : raw;
        onChange(field.path, next);
    };

    return (
        <Stack
            direction='row'
            spacing={1}
            sx={{
                alignItems: 'flex-start'
            }}
        >
            {field.kind === 'color' && (
                <input
                    type='color'
                    aria-label={t('{name} colour picker', {
                        name: field.label
                    })}
                    // It only knows #rrggbb. How much one sees through a colour stays as it is.
                    value={toHex(String(field.value))}
                    onChange={({ target }) =>
                        onChange(
                            field.path,
                            withHex(String(field.value), target.value)
                        )
                    }
                    style={{
                        width: 44,
                        height: 44,
                        marginTop: 8,
                        border: 'none',
                        background: 'none'
                    }}
                />
            )}
            <TextField
                fullWidth
                size='small'
                label={field.label}
                name={field.path}
                value={String(field.value)}
                onChange={handleChange}
                error={error !== null}
                helperText={error ?? field.path}
                slotProps={{ htmlInput: { 'data-token-path': field.path } }}
            />
        </Stack>
    );
};

export default TokenEditor;
