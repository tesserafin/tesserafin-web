import type { LogLevel } from 'lib/tesserafin-sdk';
import React from 'react';

import { ActivityLogEntryCell } from '../types/ActivityLogEntryCell';
import LogLevelBadge from './LogLevelBadge';

const LogLevelCell = ({ cell }: ActivityLogEntryCell) => {
    const level = cell.getValue<LogLevel | undefined>();
    return level ? <LogLevelBadge level={level} /> : undefined;
};

export default LogLevelCell;
