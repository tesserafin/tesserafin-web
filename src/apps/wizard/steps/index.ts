import type { FC } from 'react';

import type { WizardStepName } from '../routes/steps';

import Finish from './Finish';
import Library from './Library';
import Packs from './Packs';
import Posters from './Posters';
import RemoteAccess from './RemoteAccess';
import Start from './Start';
import User from './User';

export const STEPS: Record<WizardStepName, FC> = {
    start: Start,
    user: User,
    library: Library,
    posters: Posters,
    packs: Packs,
    remoteaccess: RemoteAccess,
    finish: Finish
};
