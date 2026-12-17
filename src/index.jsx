import {api} from "./api.js";
import {VolumeController} from "./controller.js";
import {clearModuleCache} from "./discord.js";
import {initI18n, t} from "./i18n.js";
import {Overrides} from "./overrides.js";
import {Settings} from "./settings.js";
import {VolumeMenu} from "./ui/menu.jsx";
import {SettingsPanel} from "./ui/SettingsPanel.jsx";
import {Updater} from "./updater.js";
import css from "./styles.css";

export default class UnlimitedVolume {
    constructor(meta) {
        this.meta = meta;
    }

    start() {
        this.settings = new Settings();
        initI18n(this.settings);
        api.DOM.addStyle(css);

        this.overrides = new Overrides();
        this.controller = new VolumeController(this.settings, this.overrides);
        try {
            this.controller.start();
        }
        catch (error) {
            api.Logger.error(t("log.startFailed"), error);
        }

        this.menu = new VolumeMenu(this.controller, this.settings);
        this.menu.start();

        this.updater = new Updater(this.meta, this.settings);
        this.updater.start();
    }

    stop() {
        this.updater?.stop();
        this.menu?.stop();
        this.controller?.stop();
        this.overrides?.flush();
        this.settings?.flush();
        api.Patcher.unpatchAll();
        api.DOM.removeStyle();
        clearModuleCache();
        initI18n(null);
    }

    getSettingsPanel() {
        return <SettingsPanel settings={this.settings} controller={this.controller} updater={this.updater}
            version={this.meta.version}/>;
    }
}
