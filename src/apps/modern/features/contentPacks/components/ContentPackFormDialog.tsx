import Button from 'ui/components/Button/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, {
    useEffect,
    useId,
    useState,
    type FC,
    type FormEvent
} from 'react';

import globalize from 'lib/globalize';
import { ContentPackMedia } from 'lib/tesserafin-sdk/generated/models/content-pack-media';

import type { ContentPackDto } from '../adapters/contentPacksApi';
import { PACK_MEDIA, packMediaOf } from '../constants/packMedia';
import { isNameConflictError } from '../utils/contentPackWriteErrors';

export interface ContentPackFormValues {
    Name: string;
    Description?: string | null;
    Media: ContentPackMedia;
    FillsItself: boolean;
}

export interface ContentPackFormDialogProps {
    open: boolean;
    /** Dialog heading. Create and rename are the same form under two titles. */
    title: string;
    submitLabel: string;
    /** The pack to change. Without one, the form makes a new one. */
    pack?: ContentPackDto | null;
    isPending: boolean;
    error: unknown;
    onSubmit: (values: ContentPackFormValues) => void;
    onClose: () => void;
}

/**
 * The form of a new pack and of one that is there (#138 §7).
 *
 * One component for both, because they are the same form: a name, an optional description, what the
 * pack is for, whether it fills itself, and a submit. Splitting them would put the trimming rule, the conflict message and the pending state in
 * two places that could disagree.
 *
 * ## What is validated here, and what is not
 *
 * Exactly one thing: a name that is empty after trimming is not submitted, because sending it would
 * spend a round-trip to be told what the form already knows. LENGTH is deliberately NOT checked
 * here — the server owns that rule, and a client copy of it would be a second, silently divergent
 * limit. A rejected length arrives as a `400` and is shown inline, in the dialog, with the field
 * still focused and the typed value still there.
 *
 * A duplicate name arrives as a `409` and gets its own message, because "that name is taken" is
 * actionable in a way that "there was an error" is not.
 */
const ContentPackFormDialog: FC<ContentPackFormDialogProps> = ({
    open,
    title,
    submitLabel,
    pack,
    isPending,
    error,
    onSubmit,
    onClose
}) => {
    const errorId = useId();
    const helpId = useId();
    const [name, setName] = useState(pack?.Name ?? '');
    const [description, setDescription] = useState(pack?.Description ?? '');
    const [media, setMedia] = useState(packMediaOf(pack).value);
    const [fillsItself, setFillsItself] = useState(Boolean(pack?.FillsItself));
    const [touched, setTouched] = useState(false);

    // Again whenever the dialog is opened, or for a different pack. The same pack may be read again
    // meanwhile, for the count of its items: what was typed stays.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
    useEffect(() => {
        if (open) {
            setName(pack?.Name ?? '');
            setDescription(pack?.Description ?? '');
            setMedia(packMediaOf(pack).value);
            setFillsItself(Boolean(pack?.FillsItself));
            setTouched(false);
        }
    }, [open, pack?.Id]);

    const trimmed = name.trim();
    const isEmpty = trimmed.length === 0;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        setTouched(true);
        if (isEmpty || isPending) return;
        onSubmit({
            Name: trimmed,
            // An empty description is sent as `null`, not as `''`: "no description" is a value the
            // server understands, and an empty string would be a description that renders as blank.
            Description: description.trim() === '' ? null : description.trim(),
            Media: media,
            FillsItself: fillsItself && media !== ContentPackMedia.Any
        });
    };

    let message: string | null = null;
    if (touched && isEmpty) {
        message = globalize.translate('MessageContentPackNameRequired');
    } else if (isNameConflictError(error)) {
        message = globalize.translate('MessageContentPackNameConflict');
    } else if (error) {
        message = globalize.translate('ErrorDefault');
    }

    return (
        <Dialog open={open} onClose={onClose} maxWidth='xs' fullWidth>
            <DialogTitle>{title}</DialogTitle>
            <form onSubmit={handleSubmit} data-content-packs='form'>
                <DialogContent>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            autoFocus
                            // The one client-side rule, stated to assistive technology as well as
                            // enforced in the submit handler.
                            required
                            name='contentPackName'
                            label={globalize.translate('LabelName')}
                            value={name}
                            error={touched && isEmpty}
                            onChange={(event) => setName(event.target.value)}
                            slotProps={{
                                htmlInput: {
                                    'aria-describedby': message
                                        ? errorId
                                        : undefined
                                }
                            }}
                        />
                        <TextField
                            fullWidth
                            multiline
                            minRows={3}
                            name='contentPackDescription'
                            label={globalize.translate(
                                'LabelContentPackDescription'
                            )}
                            value={description}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                        />
                        <TextField
                            select
                            fullWidth
                            name='contentPackMedia'
                            label={globalize.translate('LabelContentPackMedia')}
                            value={media}
                            onChange={(event) => {
                                const next = event.target
                                    .value as ContentPackMedia;
                                // What one expects of a pack of the films is all the films.
                                if (media === ContentPackMedia.Any)
                                    setFillsItself(true);
                                setMedia(next);
                            }}
                            slotProps={{ select: { native: true } }}
                        >
                            {PACK_MEDIA.map(({ value, label }) => (
                                <option key={value} value={value}>
                                    {globalize.translate(label)}
                                </option>
                            ))}
                        </TextField>
                        {media !== ContentPackMedia.Any && (
                            <div>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            name='contentPackFillsItself'
                                            checked={fillsItself}
                                            onChange={(event) =>
                                                setFillsItself(
                                                    event.target.checked
                                                )
                                            }
                                            slotProps={{
                                                input: {
                                                    'aria-describedby': helpId
                                                }
                                            }}
                                        />
                                    }
                                    label={globalize.translate(
                                        'OptionContentPackFillsItself'
                                    )}
                                />
                                <FormHelperText id={helpId}>
                                    {globalize.translate(
                                        'OptionContentPackFillsItselfHelp'
                                    )}
                                </FormHelperText>
                            </div>
                        )}
                    </Stack>

                    {message && (
                        <p
                            id={errorId}
                            role='alert'
                            data-content-packs='form-error'
                        >
                            {message}
                        </p>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} variant='text' type='button'>
                        {globalize.translate('ButtonCancel')}
                    </Button>
                    <Button type='submit' disabled={isPending}>
                        {submitLabel}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default ContentPackFormDialog;
