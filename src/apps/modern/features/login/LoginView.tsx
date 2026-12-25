import Button from 'ui/components/Button/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Fingerprint from '@mui/icons-material/Fingerprint';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import React, {
    type FC,
    type FormEvent,
    type ReactNode,
    useEffect,
    useId,
    useRef,
    useState
} from 'react';

import globalize from 'lib/globalize';
import { useProtectedSurface } from 'themes/platform/protectedSurface';
import { Surface } from 'ui/components/Surface/Surface';
import { Title } from 'ui/components/Title/Title';
import { usePresentation } from 'ui/presentation/PresentationContext';

import './LoginView.scss';

/** A user the server lists on its sign-in page (`/Users/Public`). */
export interface LoginUser {
    id: string;
    name: string;
    hasPassword: boolean;
    imageUrl?: string;
}

export interface LoginViewProps {
    /** `undefined` while the list loads; an empty list opens the manual form with no way back. */
    users: LoginUser[] | undefined;
    /** Sign in. `remember` is absent for a user without a password, picked from a tile. */
    onSignIn: (name: string, password: string, remember?: boolean) => void;
    /** Starting value of "remember me" (`appSettings.enableAutoLogin()`). */
    rememberDefault: boolean;
    /** A request is running: the form is read-only. */
    busy?: boolean;
    /** A translated error shown under the password field, cleared by the next edit. */
    error?: string;
    onForgotPassword?: () => void;
    /** Absent when the app cannot hold several servers. */
    onSelectServer?: () => void;
    /** The Quick Connect area, rendered under the actions when the server enables it. */
    quickConnect?: ReactNode;
    /**
     * Passkey sign-in (RFC-0012 §5.3), present only when it can work on this page. `autofill` also
     * offers the person's passkeys in the username field.
     */
    passkey?: { onSignIn: () => void; autofill: boolean };
    /** Sanitised HTML of the server's login disclaimer. */
    disclaimerHtml?: string;
}

const initialOf = (name: string) => name.trim().charAt(0).toUpperCase() || '?';

/**
 * The sign-in page. It owns only what the person types and which form shows; the page route
 * (`routes/login.tsx`) talks to the server, and the Theme Studio preview renders this same
 * component against fixtures. `presentation.page.login` picks the layout and the user tiles; it
 * never changes what is offered.
 */
export const LoginView: FC<LoginViewProps> = ({
    users,
    onSignIn,
    rememberDefault,
    busy = false,
    error,
    onForgotPassword,
    onSelectServer,
    quickConnect,
    passkey,
    disclaimerHtml
}) => {
    // Sign-in decides trust: a theme's free CSS never reaches it (RFC-0007 §7.2).
    useProtectedSurface();
    const { layout, users: userStyle } = usePresentation().page.login;
    const titleId = useId();
    const [manual, setManual] = useState(false);
    const [name, setName] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [remember, setRemember] = useState(rememberDefault);
    const [errorShown, setErrorShown] = useState(error);
    const nameRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const focusTarget = useRef<'name' | 'password'>('name');

    const hasUsers = (users?.length ?? 0) > 0;
    const formShown = users !== undefined && (manual || !hasUsers);

    useEffect(() => {
        setErrorShown(error);
        if (error) {
            setPassword('');
            passwordRef.current?.focus();
        }
    }, [error]);

    useEffect(() => {
        if (!formShown) return;
        (focusTarget.current === 'password'
            ? passwordRef
            : nameRef
        ).current?.focus();
    }, [formShown]);

    const openForm = (userName: string, focus: 'name' | 'password') => {
        setName(userName);
        setPassword('');
        setErrorShown(undefined);
        focusTarget.current = focus;
        setManual(true);
    };

    const onPickUser = (user: LoginUser) => {
        if (user.hasPassword) {
            openForm(user.name, 'password');
        } else {
            onSignIn(user.name, '');
        }
    };

    const onSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busy) return;
        onSignIn(name, password, remember);
    };

    const content = (
        <div className='rf-login__content'>
            <Title kind='page' id={titleId} className='rf-login__title'>
                {globalize.translate('HeaderPleaseSignIn')}
            </Title>

            {users === undefined && (
                <p className='rf-login__status' role='status'>
                    {globalize.translate('Loading')}
                </p>
            )}

            {formShown ? (
                <form
                    className='rf-login__form'
                    aria-labelledby={titleId}
                    onSubmit={onSubmit}
                >
                    <Stack spacing={2}>
                        <TextField
                            id='txtManualName'
                            inputRef={nameRef}
                            label={globalize.translate('LabelUser')}
                            value={name}
                            onChange={(event) => {
                                setName(event.target.value);
                                setErrorShown(undefined);
                            }}
                            required
                            fullWidth
                            disabled={busy}
                            slotProps={{
                                htmlInput: {
                                    autoComplete: passkey?.autofill
                                        ? 'username webauthn'
                                        : 'username',
                                    autoCapitalize: 'off',
                                    spellCheck: false
                                }
                            }}
                        />
                        <TextField
                            id='txtManualPassword'
                            inputRef={passwordRef}
                            label={globalize.translate('LabelPassword')}
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(event) => {
                                setPassword(event.target.value);
                                setErrorShown(undefined);
                            }}
                            fullWidth
                            disabled={busy}
                            error={Boolean(errorShown)}
                            helperText={errorShown}
                            slotProps={{
                                htmlInput: {
                                    autoComplete: 'current-password'
                                },
                                formHelperText: { role: 'alert' },
                                input: {
                                    endAdornment: (
                                        <InputAdornment position='end'>
                                            <IconButton
                                                edge='end'
                                                aria-label={globalize.translate(
                                                    showPassword
                                                        ? 'HidePassword'
                                                        : 'ShowPassword'
                                                )}
                                                aria-pressed={showPassword}
                                                onClick={() =>
                                                    setShowPassword(
                                                        (shown) => !shown
                                                    )
                                                }
                                            >
                                                {showPassword ? (
                                                    <VisibilityOff />
                                                ) : (
                                                    <Visibility />
                                                )}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }
                            }}
                        />
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={remember}
                                    onChange={(event) =>
                                        setRemember(event.target.checked)
                                    }
                                    disabled={busy}
                                />
                            }
                            label={globalize.translate('RememberMe')}
                        />
                        <Button
                            type='submit'
                            variant='contained'
                            size='large'
                            fullWidth
                            disabled={busy}
                        >
                            {globalize.translate('ButtonSignIn')}
                        </Button>
                        {hasUsers && (
                            <Button
                                type='button'
                                variant='text'
                                fullWidth
                                disabled={busy}
                                onClick={() => setManual(false)}
                            >
                                {globalize.translate('ButtonCancel')}
                            </Button>
                        )}
                    </Stack>
                </form>
            ) : (
                hasUsers && (
                    <>
                        <ul
                            className='rf-login__users'
                            data-rf-login-users={userStyle}
                            aria-labelledby={titleId}
                        >
                            {users?.map((user) => (
                                <li key={user.id}>
                                    <button
                                        type='button'
                                        className='rf-login__user'
                                        disabled={busy}
                                        onClick={() => onPickUser(user)}
                                    >
                                        <span
                                            className='rf-login__avatar'
                                            data-rf-slot='avatar'
                                            aria-hidden='true'
                                            style={
                                                user.imageUrl
                                                    ? {
                                                          backgroundImage: `url("${user.imageUrl}")`
                                                      }
                                                    : undefined
                                            }
                                        >
                                            {user.imageUrl
                                                ? null
                                                : initialOf(user.name)}
                                        </span>
                                        <span className='rf-login__user-name'>
                                            {user.name}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        {errorShown && (
                            <p className='rf-login__error' role='alert'>
                                {errorShown}
                            </p>
                        )}
                        <Button
                            type='button'
                            variant='outlined'
                            fullWidth
                            disabled={busy}
                            onClick={() => openForm('', 'name')}
                        >
                            {globalize.translate('ButtonManualLogin')}
                        </Button>
                    </>
                )
            )}

            {passkey && users !== undefined && (
                <Button
                    type='button'
                    variant='outlined'
                    fullWidth
                    startIcon={<Fingerprint />}
                    disabled={busy}
                    onClick={passkey.onSignIn}
                    className='rf-login__passkey'
                >
                    {globalize.translate('ButtonSignInWithPasskey')}
                </Button>
            )}

            {quickConnect}

            <Stack spacing={1} className='rf-login__actions'>
                {onForgotPassword && (
                    <Button
                        type='button'
                        variant='text'
                        fullWidth
                        onClick={onForgotPassword}
                    >
                        {globalize.translate('ButtonForgotPassword')}
                    </Button>
                )}
                {onSelectServer && (
                    <Button
                        type='button'
                        variant='text'
                        fullWidth
                        onClick={onSelectServer}
                    >
                        {globalize.translate('ButtonChangeServer')}
                    </Button>
                )}
            </Stack>

            {disclaimerHtml ? (
                <div
                    className='rf-login__disclaimer'
                    // Sanitised by the route (DOMPurify), as the legacy page did.
                    dangerouslySetInnerHTML={{ __html: disclaimerHtml }}
                />
            ) : null}
        </div>
    );

    return (
        <div className='rf-login' data-rf-login-layout={layout}>
            {layout === 'centered' ? (
                content
            ) : (
                <Surface className='rf-login__panel'>{content}</Surface>
            )}
        </div>
    );
};

export default LoginView;
