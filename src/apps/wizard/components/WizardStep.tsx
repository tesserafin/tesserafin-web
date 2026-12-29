import React, {
    type FC,
    type FormEvent,
    type PropsWithChildren,
    useEffect,
    useRef,
    useState
} from 'react';
import Alert from '@mui/material/Alert';
import { useNavigate } from 'react-router-dom';

import Page from 'components/Page';
import globalize from 'lib/globalize';
import Button from 'ui/components/Button/Button';
import { Icon, type IconName } from 'ui/components/Icon/Icon';
import { Title } from 'ui/components/Title/Title';

import { WIZARD_STEPS, type WizardStepName } from '../routes/steps';

/** Why a step cannot be left, in words for the person who fills it in. */
export class StepError extends Error {}

interface WizardStepProps {
    step: WizardStepName;
    title: string;
    /** What the step does before the next one opens. It throws a `StepError` to stay. */
    submit?: () => Promise<void>;
    submitLabel?: string;
    submitIcon?: IconName;
}

/** The page of a step: its title, its form, and the way to the steps around it. */
export const WizardStep: FC<PropsWithChildren<WizardStepProps>> = ({
    step,
    title,
    submit,
    submitLabel = globalize.translate('ButtonContinue'),
    submitIcon = 'arrow_forward',
    children
}) => {
    const navigate = useNavigate();
    const running = useRef(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const message = useRef<HTMLDivElement>(null);
    const place = WIZARD_STEPS.indexOf(step);

    useEffect(() => {
        if (error) message.current?.focus();
    }, [error]);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (running.current) return;
        running.current = true;
        setBusy(true);
        setError(undefined);
        try {
            await submit?.();
            if (place + 1 < WIZARD_STEPS.length)
                navigate(`/wizard/${WIZARD_STEPS[place + 1]}`);
        } catch (reason) {
            if (!(reason instanceof StepError))
                console.warn(`[Wizard > ${step}] the step failed`);
            setError(
                reason instanceof StepError
                    ? reason.message
                    : globalize.translate('ErrorDefault')
            );
        } finally {
            running.current = false;
            setBusy(false);
        }
    };

    return (
        <Page
            id={`wizard${step[0].toUpperCase()}${step.slice(1)}Page`}
            className='standalonePage wizardPage'
            title={title}
        >
            <form className='wizardContent' onSubmit={onSubmit}>
                <header>
                    <p className='wizardPlace'>
                        {globalize.translate(
                            'WizardStepOf',
                            place + 1,
                            WIZARD_STEPS.length
                        )}
                    </p>
                    <Title kind='page'>{title}</Title>
                </header>

                {children}

                {error && (
                    <Alert
                        ref={message}
                        className='wizardError'
                        severity='error'
                        tabIndex={-1}
                    >
                        {error}
                    </Alert>
                )}

                <div className='wizardNavigation'>
                    {place > 0 && (
                        <Button
                            variant='outlined'
                            size='large'
                            disabled={busy}
                            startIcon={<Icon name='arrow_back' />}
                            onClick={() =>
                                navigate(`/wizard/${WIZARD_STEPS[place - 1]}`)
                            }
                        >
                            {globalize.translate('ButtonBack')}
                        </Button>
                    )}
                    <Button
                        type='submit'
                        size='large'
                        disabled={busy}
                        endIcon={<Icon name={submitIcon} />}
                    >
                        {submitLabel}
                    </Button>
                </div>
            </form>
        </Page>
    );
};
