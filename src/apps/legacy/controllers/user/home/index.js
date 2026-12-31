import HomescreenSettings from 'components/homeScreenSettings/homeScreenSettings';
import autoFocuser from 'components/autoFocuser';
import 'components/listview/listview.scss';

export default function (view, params) {
    let homescreenSettingsInstance;

    const userId = params.userId || ApiClient.getCurrentUserId();

    view.addEventListener('viewshow', function () {
        if (homescreenSettingsInstance) {
            homescreenSettingsInstance.loadData();
        } else {
            homescreenSettingsInstance = new HomescreenSettings({
                serverId: ApiClient.serverId(),
                userId: userId,
                element: view.querySelector('.homeScreenSettingsContainer'),
                enableSaveButton: true,
                enableSaveConfirmation: true,
                autoFocus: autoFocuser.isEnabled()
            });
        }
    });

    view.addEventListener('viewdestroy', function () {
        if (homescreenSettingsInstance) {
            homescreenSettingsInstance.destroy();
            homescreenSettingsInstance = null;
        }
    });
}
