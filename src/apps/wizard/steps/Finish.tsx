import Alert from '@mui/material/Alert';
import React from 'react';
import { useNavigate } from 'react-router-dom';

import globalize from 'lib/globalize';
import { getSystemApi } from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';
import { Icon } from 'ui/components/Icon/Icon';
import { Loading } from 'ui/components/Loading/Loading';

import { getStartupApi, useAnswer, wizardApi } from '../api';
import { OtherDevices } from '../components/OtherDevices';
import { WizardStep } from '../components/WizardStep';
import { healthLines } from '../health';

/** What works on the server and what does not, before it is used. Nothing here has to be mended first. */
const Finish = () => {
    const navigate = useNavigate();
    const { data, isError, isFetching, refetch } = useAnswer(
        ['Report'],
        async (api) => (await getSystemApi(api).getSetupReport()).data
    );

    return (
        <WizardStep
            step='finish'
            title={globalize.translate('HealthTitle')}
            submit={async () => {
                await getStartupApi(wizardApi()).completeWizard();
                // The application starts again, on a server that is set up.
                window.location.href = '';
            }}
            submitLabel={globalize.translate('LabelFinish')}
            submitIcon='check'
        >
            {isFetching && (
                <p role='status'>
                    <Loading /> {globalize.translate('HealthLoading')}
                </p>
            )}
            {isError && !isFetching && (
                <Alert severity='warning'>
                    {globalize.translate('HealthError')}
                </Alert>
            )}
            {data && !isFetching && (
                <ul className='wizardHealth'>
                    {healthLines(data).map(
                        ({ good, text, values = [], subject, step }) => (
                            <li key={`${text}${subject}`} data-good={good}>
                                <Icon
                                    name={good ? 'check_circle' : 'warning'}
                                    filled
                                />
                                <div>
                                    {subject && <strong>{subject}</strong>}
                                    <p>
                                        {globalize.translate(text, ...values)}
                                    </p>
                                </div>
                                {!good && step && (
                                    <Button
                                        variant='outlined'
                                        onClick={() =>
                                            navigate(`/wizard/${step}`)
                                        }
                                    >
                                        {globalize.translate('HealthMend')}
                                    </Button>
                                )}
                            </li>
                        )
                    )}
                </ul>
            )}
            <Button
                variant='text'
                startIcon={<Icon name='refresh' />}
                disabled={isFetching}
                onClick={() => refetch()}
            >
                {globalize.translate('HealthAgain')}
            </Button>
            <OtherDevices />
            <p>{globalize.translate('WizardFinishNote')}</p>
        </WizardStep>
    );
};

export default Finish;
