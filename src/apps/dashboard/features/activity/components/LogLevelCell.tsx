import type { LogLevel } from 'lib/tesserafin-sdk';
import React from 'react';

import { ActivityLogEntryCell } from '../types/ActivityLogEntryCell';
import LogLevelChip from './LogLevelChip';

const LogLevelCell = ({ cell }: ActivityLogEntryCell) => {
    const level = cell.getValue<LogLevel | undefined>();
    return level ? <LogLevelChip level={level} /> : undefined;
};

export default LogLevelCell;
