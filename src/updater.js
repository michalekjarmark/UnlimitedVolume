// Aktualizacje z GitHub Releases. Plik pluginu z najnowszego wydania (dołączany przez GitHub Actions,
// .github/workflows/release.yml) ma w nagłówku @version – jeśli jest nowsza, pokazujemy pasek BD
// z przyciskiem. Bez kliknięcia nic się nie zmienia. Po zapisaniu pliku BD sam przeładowuje plugin.
// Pobieramy przez BdApi.Net.fetch (proces główny): github.com nie wpuszcza fetch z discord.com (CORS/CSP).
// Dopóki repozytorium jest prywatne albo nie ma wydania, GitHub zwraca 404 – wtedy po cichu nic.
import {api, PLUGIN_NAME} from "./api.js";
import {t} from "./i18n.js";

const REPO = "michalekjarmark/UnlimitedVolume";
export const UPDATE_URL = `https://github.com/${REPO}/releases/latest/download/${PLUGIN_NAME}.plugin.js`;
const FIRST_CHECK_MS = 15 * 1000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

/** Metadane z pierwszego komentarza JSDoc pliku pluginu (@name, @version). */
export function parseMeta(text) {
    const header = /^\s*\/\*\*([\s\S]*?)\*\//.exec(text)?.[1];
    if (!header) return null;
    const field = name => new RegExp(`@${name}\\s+(\\S+)`).exec(header)?.[1] ?? null;
    return {name: field("name"), version: field("version")};
}

/** -1, 0 albo 1, jak w sortowaniu; "1.10.0" > "1.9.2". Część po „-” (np. -beta) pomijamy. */
export function compareVersions(a, b) {
    const parts = version => String(version).split("-")[0].split(".").map(part => parseInt(part, 10) || 0);
    const [x, y] = [parts(a), parts(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        const diff = (x[i] ?? 0) - (y[i] ?? 0);
        if (diff) return Math.sign(diff);
    }
    return 0;
}

export class Updater {
    /**
     * @param {{version: string, filename?: string}} meta metadane BD (konstruktor pluginu)
     * @param {import("./settings.js").Settings} settings
     */
    constructor(meta, settings) {
        this.meta = meta;
        this.settings = settings;
        this.timer = 0;
        this.interval = 0;
        this.closeNotice = null;
        /** wersja, którą już zaproponowaliśmy w tej sesji (bez powtarzania paska co 6 h) */
        this.offered = null;
        this.unsubscribe = settings.subscribe(values => {
            if (values.checkUpdates && !this.interval) this.schedule();
            if (!values.checkUpdates && this.interval) this.cancel();
        });
    }

    start() {
        if (this.settings.get("checkUpdates")) this.schedule();
    }

    stop() {
        this.unsubscribe();
        this.cancel();
        this.closeNotice?.(true);
        this.closeNotice = null;
    }

    schedule() {
        this.cancel();
        this.timer = setTimeout(() => this.check(), FIRST_CHECK_MS);
        this.interval = setInterval(() => this.check(), CHECK_EVERY_MS);
    }

    cancel() {
        clearTimeout(this.timer);
        clearInterval(this.interval);
        this.timer = this.interval = 0;
    }

    /** @param {{manual?: boolean}} [options] manual – z przycisku w ustawieniach: zawsze jakiś komunikat */
    async check({manual = false} = {}) {
        try {
            const response = await BdApi.Net.fetch(UPDATE_URL, {redirect: "follow", maxRedirects: 10, timeout: 30000});
            if (!response.ok) {
                api.Logger.info(t("update.notPublished", {status: response.status}));
                if (manual) api.UI.showToast(t("update.notPublished", {status: response.status}), {type: "info"});
                return;
            }
            const text = await response.text();
            const remote = parseMeta(text);
            if (remote?.name !== PLUGIN_NAME || !remote.version) throw new Error(t("update.invalid"));
            if (compareVersions(remote.version, this.meta.version) <= 0) {
                if (manual) api.UI.showToast(t("update.upToDate", {version: this.meta.version}), {type: "success"});
                return;
            }
            if (manual || this.offered !== remote.version) this.offer(remote.version, text);
        }
        catch (error) {
            api.Logger.warn(t("update.failed", {message: error.message}), error);
            if (manual) api.UI.showToast(t("update.failed", {message: error.message}), {type: "error"});
        }
    }

    offer(version, text) {
        this.offered = version;
        this.closeNotice?.(true);
        this.closeNotice = api.UI.showNotice(t("update.available", {version}), {
            type: "info",
            timeout: 0,
            buttons: [{
                label: t("update.install"),
                onClick: close => {
                    close();
                    this.install(version, text);
                }
            }]
        });
    }

    install(version, text) {
        try {
            // BD udostępnia pluginom tylko część modułów Node, ale fs jest wśród nich.
            const fs = require("fs");
            const file = `${BdApi.Plugins.folder}/${this.meta.filename || `${PLUGIN_NAME}.plugin.js`}`;
            fs.writeFileSync(file, text);
            api.UI.showToast(t("update.installed", {version}), {type: "success"});
        }
        catch (error) {
            api.Logger.error(t("update.installFailed", {message: error.message}), error);
            api.UI.showToast(t("update.installFailed", {message: error.message}), {type: "error"});
        }
    }
}
