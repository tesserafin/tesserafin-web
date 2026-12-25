import BackspaceIcon from '@mui/icons-material/BackspaceOutlined';
import SpaceBarIcon from '@mui/icons-material/SpaceBar';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

const KEYS = [...'abcdefghijklmnopqrstuvwxyz0123456789'];

/** What a remote writes with, on a television whose browser has no keyboard to show. */
const SearchKeys: FC<{
    onWrite: (change: (text: string) => string) => void;
}> = ({ onWrite }) => (
    <div className='rf-search__keys'>
        {KEYS.map((key) => (
            <button
                key={key}
                type='button'
                data-rf-slot='button'
                onClick={() => onWrite((text) => text + key)}
            >
                {key}
            </button>
        ))}
        <button
            type='button'
            className='rf-search__space'
            data-rf-slot='button'
            aria-label={globalize.translate('ButtonSpace')}
            onClick={() => onWrite((text) => `${text} `)}
        >
            <SpaceBarIcon />
        </button>
        <button
            type='button'
            data-rf-slot='button'
            aria-label={globalize.translate('ButtonBackspace')}
            onClick={() => onWrite((text) => text.slice(0, -1))}
        >
            <BackspaceIcon />
        </button>
    </div>
);

export default SearchKeys;
