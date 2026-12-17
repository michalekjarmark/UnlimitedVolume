import {api} from "../api.js";
import {describeUser} from "../discord.js";
import {t} from "../i18n.js";
import {HARD_MAX} from "../volume.js";
import {useOverrides, useSetting} from "./hooks.js";

const {Fragment, useState} = BdApi.React;

const BOOST_MARKERS = [100, 200, 300, 400];
const SLIDER_MAX_OPTIONS = [200, 300, 400, 600, 1000];

/**
 * @param {{settings: import("../settings.js").Settings,
 *          controller: import("../controller.js").VolumeController,
 *          updater: import("../updater.js").Updater|undefined, version: string}} props
 */
export function SettingsPanel({settings, controller, updater, version}) {
    // Zmiana języka buduje panel od nowa (key niżej), żeby wszystkie napisy się przełączyły.
    const language = useSetting(settings, "language");
    const v = settings.values;

    const panel = api.UI.buildSettingsPanel({
        onChange: (_category, id, value) => settings.set(id, typeof value === "number" ? Math.round(value) : value),
        settings: [
            {
                type: "category", id: "users", name: t("settings.users"), collapsible: true, shown: true,
                settings: [
                    {
                        type: "dropdown", id: "sliderMax", name: t("settings.sliderMax"),
                        note: t("settings.sliderMaxNote", {max: HARD_MAX}),
                        value: v.sliderMax,
                        options: SLIDER_MAX_OPTIONS.map(value => ({label: `${value}%`, value}))
                    },
                    {
                        type: "switch", id: "showBalance", name: t("settings.showBalance"),
                        note: t("settings.showBalanceNote"), value: v.showBalance
                    }
                ]
            },
            {
                type: "category", id: "soundboard", name: t("settings.soundboard"), collapsible: true, shown: true,
                settings: [
                    {
                        type: "slider", id: "soundboardBoost", name: t("settings.soundboardBoost"), units: "%",
                        note: t("settings.soundboardBoostNote"),
                        value: v.soundboardBoost, min: 100, max: 400, markers: BOOST_MARKERS
                    }
                ]
            },
            {
                type: "category", id: "output", name: t("settings.output"), collapsible: true, shown: true,
                settings: [
                    {
                        type: "slider", id: "outputBoost", name: t("settings.outputBoost"), units: "%",
                        note: t("settings.outputBoostNote"),
                        value: v.outputBoost, min: 100, max: 400, markers: BOOST_MARKERS
                    }
                ]
            },
            {
                type: "category", id: "general", name: t("settings.general"), collapsible: true, shown: true,
                settings: [
                    {
                        type: "dropdown", id: "language", name: t("settings.language"),
                        note: t("settings.languageNote"),
                        value: v.language,
                        // Nazwy języków zawsze w ich własnym języku.
                        options: [
                            {label: t("settings.languageAuto"), value: "auto"},
                            {label: "English", value: "en"},
                            {label: "Polski", value: "pl"}
                        ]
                    }
                ]
            },
            {
                type: "category", id: "updates", name: t("settings.updates"), collapsible: true, shown: false,
                settings: [
                    {
                        type: "switch", id: "checkUpdates", name: t("settings.checkUpdates"),
                        note: t("settings.checkUpdatesNote"), value: v.checkUpdates
                    },
                    {
                        type: "button", id: "checkNow", name: t("settings.checkNow", {version}),
                        note: t("settings.checkNowNote"),
                        children: t("settings.checkNowButton"),
                        disabled: !updater,
                        onClick: () => updater?.check({manual: true})
                    }
                ]
            }
        ]
    });
    return (
        <Fragment key={language}>
            <OverridesList controller={controller}/>
            {panel}
        </Fragment>
    );
}

/** Osoby i streamy podgłośnione ponad 200% – z edycją i resetem. */
function OverridesList({controller}) {
    const entries = useOverrides(controller);
    const rows = entries
        .map(entry => ({...entry, user: describeUser(entry.userId)}))
        .map(entry => ({...entry, name: entry.user.name ?? controller.overrides.nameOf(entry.userId) ?? entry.userId}))
        .sort((a, b) => a.name.localeCompare(b.name) || a.context.localeCompare(b.context));

    return (
        <section className="uv-list">
            <h3 className="uv-list-title">{t("list.title")}</h3>
            <p className="uv-list-note">{t("list.note")}</p>
            {rows.length === 0
                ? <div className="uv-list-empty">{t("list.empty")}</div>
                : rows.map(row => <OverrideRow key={`${row.context}:${row.userId}`} controller={controller} row={row}/>)}
            {rows.length > 1 && (
                <div className="uv-list-actions">
                    <button type="button" className="uv-button uv-button-danger"
                        onClick={() => rows.forEach(row => controller.resetUser(row.userId, row.context))}>
                        {t("list.resetAll")}
                    </button>
                </div>
            )}
        </section>
    );
}

function OverrideRow({controller, row}) {
    const [text, setText] = useState(null);
    const commit = () => {
        if (text === null) return;
        const number = parseFloat(text.replace(",", "."));
        setText(null);
        if (Number.isFinite(number)) controller.setUserVolume(row.userId, row.context, number);
    };
    return (
        <div className="uv-row">
            {row.user.avatar
                ? <img className="uv-avatar" src={row.user.avatar} alt=""/>
                : <div className="uv-avatar uv-avatar-empty">{row.name.slice(0, 1).toUpperCase()}</div>}
            <div className="uv-row-name">
                <div className="uv-row-title">{row.name}</div>
                <div className="uv-row-context">{t(row.context === "stream" ? "list.stream" : "list.voice")}</div>
            </div>
            <div className="uv-input">
                <input type="text" inputMode="numeric" maxLength={5} value={text ?? String(row.value)}
                    aria-label={t("list.volumeOf", {name: row.name})}
                    onChange={event => setText(event.target.value.replace(/[^\d.,]/g, ""))}
                    onBlur={commit}
                    onKeyDown={event => {
                        if (event.key === "Enter") commit();
                    }}/>
                <span className="uv-unit">%</span>
            </div>
            <button type="button" className="uv-button" onClick={() => controller.resetUser(row.userId, row.context)}>
                {t("list.reset")}
            </button>
        </div>
    );
}
