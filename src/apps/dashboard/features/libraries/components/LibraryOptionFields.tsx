import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import React, { type FC, useId } from 'react';

import { useCultures } from 'hooks/useCultures';
import { useExpertMode } from 'hooks/useExpertMode';
import globalize from 'lib/globalize';
import type { LibraryOptions } from 'lib/tesserafin-sdk';
import { SelectField } from 'ui/components/Field/SelectField';

import { hasTitles } from '../utils/hasTitles';

interface TickProps {
    label: string;
    help?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}

const Tick: FC<TickProps> = ({ label, help, checked, onChange }) => {
    const helpId = useId();
    return (
        <FormControl>
            <FormControlLabel
                label={globalize.translate(label)}
                control={
                    <Checkbox
                        checked={checked}
                        onChange={(event) => onChange(event.target.checked)}
                        slotProps={{
                            input: {
                                'aria-describedby': help ? helpId : undefined
                            }
                        }}
                    />
                }
            />
            {help && (
                <FormHelperText id={helpId}>
                    {globalize.translate(help)}
                </FormHelperText>
            )}
        </FormControl>
    );
};

/** The libraries without a timeline to show images on. */
const WITHOUT_VIDEO = ['music', 'books', 'boxsets'];

interface LibraryOptionFieldsProps {
    type: string;
    options: LibraryOptions;
    onChange: (changed: LibraryOptions) => void;
}

/** What the dashboard lets one choose for a library, besides its folders. */
export const LibraryOptionFields: FC<LibraryOptionFieldsProps> = ({
    type,
    options,
    onChange
}) => {
    const { data: cultures } = useCultures();
    const [isExpert] = useExpertMode();
    const language = options.PreferredMetadataLanguage ?? '';
    const languages = (cultures ?? []).filter(hasTitles).map((culture) => ({
        value: culture.TwoLetterISOLanguageName ?? '',
        label: culture.DisplayName ?? ''
    }));

    return (
        <>
            <SelectField
                id='selectLibraryLanguage'
                label={globalize.translate('LibraryLanguage')}
                options={[
                    {
                        value: '',
                        label: globalize.translate('LibraryLanguageOfServer')
                    },
                    // The language stays readable until the list is there, or when it is not in it.
                    ...(language &&
                    !languages.some(({ value }) => value === language)
                        ? [{ value: language, label: language }]
                        : []),
                    ...languages
                ]}
                value={language}
                onChange={(value) =>
                    onChange({ PreferredMetadataLanguage: value || null })
                }
            />
            {!WITHOUT_VIDEO.includes(type) && (
                <Tick
                    label='LibraryPreviews'
                    help='LibraryPreviewsHelp'
                    checked={!!options.CreatePreviews}
                    onChange={(CreatePreviews) => onChange({ CreatePreviews })}
                />
            )}
            {isExpert && (
                <>
                    <Tick
                        label='LibraryOnlineSources'
                        checked={!!options.UseOnlineSources}
                        onChange={(UseOnlineSources) =>
                            onChange({ UseOnlineSources })
                        }
                    />
                    <Tick
                        label='LibrarySaveNfo'
                        help='LibrarySaveNfoHelp'
                        checked={!!options.SaveNfo}
                        onChange={(SaveNfo) => onChange({ SaveNfo })}
                    />
                    <Tick
                        label='LibrarySaveWithMedia'
                        help='LibrarySaveWithMediaHelp'
                        checked={!!options.SaveWithMedia}
                        onChange={(SaveWithMedia) =>
                            onChange({ SaveWithMedia })
                        }
                    />
                </>
            )}
        </>
    );
};
