import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from 'ui/components/Button/Button';
import { SelectField } from 'ui/components/Field/SelectField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useRef, useState } from 'react';

import { Link } from 'react-router-dom';

import { ThemeCard } from 'apps/modern/features/appearance/components/ThemeCard';
import { officialTheme, themeChoice } from 'themes/registry';
import { packageStudio } from '../accountStudio';
import { StudioLayout, StudioPart, StudioTabs } from './StudioLayout';
import { ContrastReport } from './ContrastReport';
import {
    attachCopyFiles,
    deleteCopy,
    clearAppliedDraft,
    saveCopy,
    savedCopies
} from '../draftStorage';
import { serialiseDraft } from '../draftFormat';
import { useThemeStudio } from '../useThemeStudio';

import { PresentationEditor } from './PresentationEditor';
import { TextSlotsEditor } from './TextSlotsEditor';
import type {
    ThemePresentation,
    ThemeTextSlots
} from 'themes/platform/contract';
import { Essentials } from './Essentials';
import { LivePreview, type StudioScreen } from './LivePreview';
import { TokenEditor } from './TokenEditor';
import { PackageEditor } from './PackageEditor';
import { WebSourceEditor } from './WebSourceEditor';
import { useProtectedSurface } from 'themes/platform/protectedSurface';

import './ThemeStudio.scss';
import { t } from '../words';

const HOME: readonly StudioScreen[] = [{ label: 'Home', path: '/home' }];

const MODES = [
    { value: 'dark', label: 'Dark' },
    { value: 'light', label: 'Light' }
];

/**
 * The Theme Studio: a form on one side, and on the other the application as the draft draws it.
 *
 * Drafts stay on this device. Apply shows one here, publishing shares a validated snapshot with the
 * other devices of the account.
 */
export const ThemeStudio: FC<{
    /** Whether this device shows the draft that was applied. */
    applied?: boolean;
    /** Shows the draft that was just applied on this device, or stops showing it. */
    onApply?: (applied: boolean) => Promise<void>;
    onPublish?: (base: string, snapshot: string) => Promise<void>;
    /** Where the preview can go at once. One goes anywhere from there. */
    screens?: readonly StudioScreen[];
}> = ({ applied, onApply, onPublish, screens = HOME }) => {
    // The Studio removes a broken theme, so no theme CSS may reach it (RFC-0007 §7.2).
    useProtectedSurface();
    const [mode, setMode] = useState<'light' | 'dark'>('dark');
    const [reducedMotion, setReducedMotion] = useState(false);
    const [reducedTransparency, setReducedTransparency] = useState(false);
    const [newName, setNewName] = useState(t('My theme'));

    const [copies, setCopies] = useState(savedCopies);
    const [copyError, setCopyError] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);

    const {
        sources,
        state,
        dispatch,
        start,
        importDraft,
        exportDraft,
        apply,
        discard
    } = useThemeStudio(mode);

    const applyHere = async () => {
        if (await apply()) await onApply?.(true);
    };
    const stopApplying = async () => {
        await onApply?.(false);
        clearAppliedDraft();
    };

    // Stable, so the memoised text editor does not re-render on every token or recipe edit.
    const onTextChange = useCallback(
        (slots: ThemeTextSlots) => dispatch({ type: 'set-text', slots }),
        [dispatch]
    );

    const onToken = useCallback(
        (path: string, value: string | number) =>
            dispatch({ type: 'set-token', path, value }),
        [dispatch]
    );
    const onEssential = useCallback(
        (path: string, value: string | number) =>
            dispatch({ type: 'set-token', path, value, linked: true }),
        [dispatch]
    );
    const onPresentation = useCallback(
        (next: ThemePresentation) =>
            dispatch({ type: 'set-presentation', presentation: next }),
        [dispatch]
    );

    const [publication, setPublication] = useState<
        'saving' | 'done' | 'failed'
    >();
    const publish = async () => {
        if (!onPublish) return;
        if (!state.draft || state.issues.length) return;
        setPublication('saving');
        try {
            await onPublish(
                themeChoice(state.draft.basedOn.id, mode),
                packageStudio(state.draft, mode)
            );
            setPublication('done');
        } catch {
            setPublication('failed');
        }
    };

    const handleExport = useCallback(() => {
        const text = exportDraft();
        if (!text) return;
        // A Blob and an object URL: no server round-trip, so export works with no connection at all.
        const url = URL.createObjectURL(
            new Blob([text], { type: 'application/json' })
        );
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${state.draft?.manifest.id ?? 'theme'}.tesserafin-theme.json`;
        anchor.click();
        URL.revokeObjectURL(url);
    }, [exportDraft, state.draft]);

    const handleImportFile = useCallback(
        async (event: React.ChangeEvent<HTMLInputElement>) => {
            const file = event.target.files?.[0];
            if (!file) return;
            importDraft(await file.text());
            // Cleared so re-choosing the same file fires `change` again.
            event.target.value = '';
        },
        [importDraft]
    );

    const presentation = state.draft?.manifest.presentation ?? {};
    const alerts = (
        <>
            {copyError && (
                <Alert severity='warning'>
                    {t(
                        'The saved copies could not be updated. Check browser storage or export your draft.'
                    )}
                </Alert>
            )}

            {state.persistenceFailed && (
                <Alert severity='warning'>
                    {t(
                        'This draft cannot be saved locally — browser storage is full or unavailable. Editing still works, but the draft will be lost on reload. Export it to keep it.'
                    )}
                </Alert>
            )}

            {state.importIssues.length > 0 && (
                <Alert
                    severity='error'
                    data-testid='theme-studio-import-errors'
                >
                    <AlertTitle>{t('That file was not imported')}</AlertTitle>
                    <ul>
                        {state.importIssues.map((issue) => (
                            <li
                                key={`${issue.code}-${issue.path}-${issue.message}`}
                            >
                                {issue.message}
                            </li>
                        ))}
                    </ul>
                    {t('Your current draft is untouched.')}
                </Alert>
            )}
        </>
    );

    return (
        <Stack spacing={3} className='rf-theme-studio'>
            {!state.draft && (
                <Stack spacing={1}>
                    <Typography variant='h2'>{t('Theme Studio')}</Typography>
                    <Typography
                        variant='body2'
                        sx={{
                            color: 'text.secondary'
                        }}
                    >
                        {t(
                            'Start with a built-in theme. Edit offline, apply changes in this browser or publish a snapshot to your account.'
                        )}
                    </Typography>
                </Stack>
            )}

            {!state.draft && alerts}
            {!state.draft ? (
                <Stack spacing={2} className='rf-theme-studio__start'>
                    {copies.length > 0 && (
                        <>
                            <Typography variant='h3'>
                                {t('Saved copies')}
                            </Typography>
                            {copies.map(({ key, draft, savedAt }) => (
                                <Stack
                                    key={key}
                                    direction='row'
                                    spacing={1}
                                    sx={{
                                        alignItems: 'center',
                                        flexWrap: 'wrap'
                                    }}
                                >
                                    <Button
                                        onClick={() =>
                                            // A copy's files are in IndexedDB under its own key.
                                            void attachCopyFiles(
                                                key,
                                                draft
                                            ).then((withFiles) =>
                                                importDraft(
                                                    serialiseDraft(withFiles)
                                                )
                                            )
                                        }
                                    >
                                        {t('Open {name}', {
                                            name: draft.manifest.name
                                        })}
                                    </Button>
                                    <Typography variant='body2'>
                                        {draft.basedOn.name} ·{' '}
                                        {new Date(savedAt).toLocaleString()}
                                    </Typography>
                                    <Button
                                        color='error'
                                        onClick={() => {
                                            if (
                                                !window.confirm(
                                                    t('Delete this saved copy?')
                                                )
                                            )
                                                return;
                                            setCopyError(!deleteCopy(key));
                                            setCopies(savedCopies());
                                        }}
                                    >
                                        {t('Delete copy')}
                                    </Button>
                                </Stack>
                            ))}
                        </>
                    )}
                    <Typography variant='h3'>
                        {t('Start a new theme')}
                    </Typography>
                    <TextField
                        label={t('Theme name')}
                        size='small'
                        value={newName}
                        onChange={(event) => setNewName(event.target.value)}
                    />
                    <Typography
                        variant='body2'
                        sx={{ color: 'text.secondary' }}
                    >
                        {t('The official theme is copied, never modified.')}
                    </Typography>
                    <div className='rf-theme-cards'>
                        {sources.map(({ id, name }) => (
                            <ThemeCard
                                key={id}
                                name={t('Copy {name}', { name })}
                                theme={officialTheme(id)}
                                onChoose={() =>
                                    start(id, newName, t('Local author'))
                                }
                            />
                        ))}
                    </div>
                    <Button
                        variant='outlined'
                        sx={{ alignSelf: 'start' }}
                        onClick={() => fileInput.current?.click()}
                    >
                        {t('Import a draft')}
                    </Button>
                </Stack>
            ) : (
                <StudioLayout>
                    <div className='rf-theme-studio__bar'>
                        <Link
                            to='/appearance'
                            data-rf-slot='button'
                            data-rf-button='quiet'
                        >
                            {t('Close')}
                        </Link>
                        <strong className='rf-theme-studio__name'>
                            {state.draft.manifest.name}
                        </strong>
                        <Button
                            variant='outlined'
                            onClick={() => dispatch({ type: 'undo' })}
                            disabled={!state.canUndo}
                        >
                            {t('Undo')}
                        </Button>
                        <Button
                            variant='outlined'
                            onClick={() => dispatch({ type: 'redo' })}
                            disabled={!state.canRedo}
                        >
                            {t('Redo')}
                        </Button>
                        <SelectField
                            name='studio-mode'
                            label={t('Mode')}
                            value={mode}
                            options={MODES.map(({ value, label }) => ({
                                value,
                                label: t(label)
                            }))}
                            onChange={(value) =>
                                setMode(value as 'light' | 'dark')
                            }
                        />
                        {applied && (
                            <Button variant='outlined' onClick={stopApplying}>
                                {t('Stop using this theme')}
                            </Button>
                        )}
                        <Button
                            variant='contained'
                            onClick={applyHere}
                            disabled={state.issues.length > 0}
                            data-testid='theme-studio-apply'
                        >
                            {t('Apply to Tesserafin')}
                        </Button>
                    </div>

                    <section
                        className='rf-theme-studio__editor'
                        aria-label={t('Theme editor')}
                    >
                        <StudioTabs />
                        {alerts}
                        {state.issues.length > 0 && (
                            <Alert
                                severity='error'
                                data-testid='theme-studio-validation'
                            >
                                <AlertTitle>
                                    {state.issues.length === 1
                                        ? t('1 value cannot be applied yet')
                                        : t(
                                              '{count} values cannot be applied yet',
                                              { count: state.issues.length }
                                          )}
                                </AlertTitle>
                                <ul>
                                    {state.issues.slice(0, 8).map((issue) => (
                                        <li
                                            key={`${issue.path}-${issue.message}`}
                                        >
                                            {issue.message}
                                        </li>
                                    ))}
                                </ul>
                            </Alert>
                        )}
                        <StudioPart part='essentials'>
                            <Essentials
                                tokens={state.draft.tokens}
                                mode={mode}
                                presentation={presentation}
                                onToken={onEssential}
                                onPresentation={onPresentation}
                            />
                        </StudioPart>
                        <StudioPart part='colours'>
                            <ContrastReport
                                colors={
                                    state.draft.tokens.color[mode] ??
                                    state.draft.tokens.color.dark
                                }
                            />
                            <TokenEditor
                                part='colours'
                                open='Colour — dark'
                                tokens={state.draft.tokens}
                                onChange={onToken}
                            />
                        </StudioPart>
                        <StudioPart part='measures'>
                            <TokenEditor
                                part='measures'
                                tokens={state.draft.tokens}
                                onChange={onToken}
                            />
                        </StudioPart>
                        <StudioPart part='components'>
                            <PresentationEditor
                                part='components'
                                presentation={presentation}
                                onChange={onPresentation}
                            />
                        </StudioPart>
                        <StudioPart part='pages'>
                            <PresentationEditor
                                part='pages'
                                presentation={presentation}
                                onChange={onPresentation}
                            />
                            <Typography variant='h3' component='h3'>
                                {t('Texts')}
                            </Typography>
                            <TextSlotsEditor
                                slots={state.draft.manifest.text?.slots}
                                onChange={onTextChange}
                            />
                        </StudioPart>
                        <StudioPart part='files'>
                            <PackageEditor
                                manifest={state.draft.manifest}
                                onAsset={(role, file) =>
                                    dispatch({ type: 'set-asset', role, file })
                                }
                                onAddFonts={(fonts) =>
                                    dispatch({ type: 'add-fonts', fonts })
                                }
                                onRemoveFont={(index) =>
                                    dispatch({ type: 'remove-font', index })
                                }
                            />
                            <WebSourceEditor
                                css={state.draft.manifest.web?.css ?? ''}
                                onChange={(css) =>
                                    dispatch({ type: 'set-source-css', css })
                                }
                            />
                        </StudioPart>
                        <StudioPart part='theme'>
                            <Typography
                                variant='body2'
                                sx={{ color: 'text.secondary' }}
                            >
                                {t('Based on {name}', {
                                    name: `${state.draft.basedOn.name} ${state.draft.basedOn.version}`
                                })}{' '}
                                · id <code>{state.draft.manifest.id}</code>
                                <br />
                                {applied
                                    ? t(
                                          'This device shows the theme you applied.'
                                      )
                                    : t('This device follows your settings.')}
                            </Typography>
                            <Button
                                variant='outlined'
                                disabled={state.issues.length > 0}
                                onClick={() => {
                                    if (
                                        !state.draft ||
                                        !saveCopy(state.draft)
                                    ) {
                                        setCopyError(true);
                                        return;
                                    }
                                    setCopies(savedCopies());
                                    setCopyError(false);
                                    discard();
                                }}
                            >
                                {t('Save a copy and close')}
                            </Button>
                            <Button variant='outlined' onClick={handleExport}>
                                {t('Export')}
                            </Button>
                            <Button
                                variant='outlined'
                                onClick={() => fileInput.current?.click()}
                            >
                                {t('Import')}
                            </Button>
                            <Button
                                variant='outlined'
                                onClick={() => dispatch({ type: 'reset' })}
                                disabled={!state.dirty}
                            >
                                {t('Reset')}
                            </Button>
                            <Button color='error' onClick={discard}>
                                {t('Discard draft')}
                            </Button>
                            {onPublish && (
                                <>
                                    <Typography variant='body2'>
                                        {t(
                                            'Share this theme’s colours, text and page layouts with your account. Device overrides still take priority. Other drafts stay here.'
                                        )}
                                    </Typography>
                                    <Button
                                        variant='outlined'
                                        disabled={
                                            publication === 'saving' ||
                                            state.issues.length > 0
                                        }
                                        onClick={publish}
                                    >
                                        {t('Publish to my account')}
                                    </Button>
                                    {publication === 'done' && (
                                        <Alert
                                            severity='success'
                                            onClose={() =>
                                                setPublication(undefined)
                                            }
                                        >
                                            {t('Account theme saved.')}
                                        </Alert>
                                    )}
                                    {publication === 'failed' && (
                                        <Alert severity='error'>
                                            {t(
                                                'Could not publish this theme. Check your connection and theme package.'
                                            )}
                                        </Alert>
                                    )}
                                </>
                            )}
                        </StudioPart>
                    </section>

                    <section
                        className='rf-theme-studio__preview'
                        aria-label={t('Theme preview')}
                    >
                        <LivePreview
                            draft={state.draft}
                            broken={state.issues.length > 0}
                            mode={mode}
                            screens={screens}
                            reducedMotion={reducedMotion}
                            reducedTransparency={reducedTransparency}
                        />
                        <div className='rf-theme-studio__stage-bar'>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={reducedMotion}
                                        onChange={(event) =>
                                            setReducedMotion(
                                                event.target.checked
                                            )
                                        }
                                    />
                                }
                                label={t('Reduced motion')}
                            />
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={reducedTransparency}
                                        onChange={(event) =>
                                            setReducedTransparency(
                                                event.target.checked
                                            )
                                        }
                                    />
                                }
                                label={t('Reduced transparency')}
                            />
                        </div>
                    </section>
                </StudioLayout>
            )}

            <input
                ref={fileInput}
                type='file'
                accept='application/json,.json'
                hidden
                onChange={handleImportFile}
                data-testid='theme-studio-import-input'
            />
        </Stack>
    );
};

export default ThemeStudio;
