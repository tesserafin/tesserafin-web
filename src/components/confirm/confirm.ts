import dialog from 'components/dialog/dialog';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';

interface ConfirmOptions {
    title?: string;
    text: string;
    cancelText?: string;
    confirmText?: string;
    primary?: string;
}

async function confirm(options: string | ConfirmOptions, title = '') {
    const { cancelText, confirmText, primary, ...question } =
        typeof options === 'string' ? { title, text: options } : options;

    await appRouter.ready();

    const answer = await dialog.show({
        ...question,
        buttons: [
            {
                name: cancelText || globalize.translate('ButtonCancel'),
                id: 'cancel',
                type: 'cancel'
            },
            {
                name: confirmText || globalize.translate('ButtonOk'),
                id: 'ok',
                type: primary === 'delete' ? 'delete' : 'submit'
            }
        ]
    });
    if (answer !== 'ok') throw new Error('Confirm dialog rejected');
}

export default confirm;
