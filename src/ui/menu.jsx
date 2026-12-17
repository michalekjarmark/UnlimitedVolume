// Menu użytkownika i streamu. Discord buduje pozycję „Głośność użytkownika/streamu” hakiem
// (userId, context) → <MenuControlItem id="user-volume" control={(props, ref) => <MenuSliderControl/>}/>.
// Patchujemy ten hak: suwak dostaje wyższy koniec i nasz onChange, a obok dochodzą pole
// z dokładną wartością i suwak balansu. Menu Discorda wymaga pozycji menu jako dzieci, więc
// zwracamy Fragment z elementami menu (własny komponent-opakowanie zepsułby nawigację).
import {api} from "../api.js";
import {canSetPan, waitForVolumeItemHook} from "../discord.js";
import {t} from "../i18n.js";
import {amplitudeToPerceptual, DEFAULT_AMPLITUDE, gainOf, HARD_MAX} from "../volume.js";
import {useRevision, useSetting, useUserVolume} from "./hooks.js";

const {cloneElement, forwardRef, useEffect, useImperativeHandle, useRef, useState} = BdApi.React;

export class VolumeMenu {
    /**
     * @param {import("../controller.js").VolumeController} controller
     * @param {import("../settings.js").Settings} settings
     */
    constructor(controller, settings) {
        this.controller = controller;
        this.settings = settings;
        this.abort = null;
        this.unpatch = null;
    }

    async start() {
        this.abort = new AbortController();
        const {signal} = this.abort;
        let found;
        try {
            found = await waitForVolumeItemHook(signal);
        }
        catch (error) {
            if (!signal.aborted) api.Logger.error(t("log.menuFailed"), error);
            return;
        }
        if (signal.aborted) return;
        if (!found) {
            api.Logger.warn(t("log.menuNotFound"));
            return;
        }
        const [exports, key] = found;
        this.unpatch = api.Patcher.after(exports, key, (_self, args, result) => this.extend(args, result));
        api.Logger.info(t("log.menuPatched"));
    }

    stop() {
        this.abort?.abort();
        this.unpatch?.();
        this.unpatch = null;
    }

    extend([userId, context = "default"], result) {
        const control = result?.props?.control;
        if (typeof control !== "function" || typeof userId !== "string") return result;
        const {controller, settings} = this;
        const {ControlItem} = BdApi.ContextMenu;
        const SliderControl = sliderTypeOf(control);
        const showBalance = Boolean(SliderControl) && settings.get("showBalance") && canSetPan();

        const volume = cloneElement(result, {
            control: (props, ref) => (
                <VolumeSlider native={control(props, ref)} controller={controller} settings={settings}
                    userId={userId} context={context}/>
            )
        });
        const exact = (
            <ControlItem id="unlimited-volume-exact" label={t("menu.exact")}
                control={(_props, ref) => (
                    <VolumeInput ref={ref} controller={controller} userId={userId} context={context}/>
                )}/>
        );
        const balance = showBalance
            ? (
                <ControlItem id="unlimited-volume-balance" label={t("menu.balance")}
                    control={(props, ref) => (
                        <SliderControl {...props} ref={ref}
                            value={controller.getBalance(userId, context)}
                            minValue={-100} maxValue={100}
                            onChange={value => controller.setBalance(userId, context, value)}
                            renderValue={formatBalance}
                            aria-label={t("menu.balance")}/>
                    )}/>
            )
            : null;
        return <>{volume}{exact}{balance}</>;
    }
}

/** Typ MenuSliderControl Discorda – bierzemy go z elementu, który zwraca oryginalny control. */
function sliderTypeOf(control) {
    try {
        return control({}, null)?.type ?? null;
    }
    catch {
        return null;
    }
}

function formatBalance(value) {
    const rounded = Math.round(value);
    if (Math.abs(rounded) < 4) return t("menu.center");
    return rounded < 0 ? t("menu.left", {value: -rounded}) : t("menu.right", {value: rounded});
}

function formatDecibels(percent) {
    if (!(percent > 0)) return "";
    const db = Math.round(20 * Math.log10(gainOf(percent)));
    return db === 0 ? "0 dB" : `${db > 0 ? "+" : "−"}${Math.abs(db)} dB`;
}

/** Suwak Discorda z wyższym końcem. Jest niekontrolowany (defaultValue), więc zmiana key go odświeża. */
function VolumeSlider({native, controller, settings, userId, context}) {
    const value = useUserVolume(controller, userId, context);
    const revision = useRevision(controller);
    const max = useSetting(settings, "sliderMax");
    return cloneElement(native, {
        key: `${revision}:${max}`,
        value: Math.min(value, max),
        maxValue: max,
        onChange: next => controller.setUserVolume(userId, context, next),
        renderValue: next => `${Math.round(next)}%`
    });
}

/** Pole z dokładną wartością (do HARD_MAX) i przyciskiem powrotu do domyślnej głośności. */
const VolumeInput = forwardRef(function VolumeInput({controller, userId, context}, ref) {
    const value = useUserVolume(controller, userId, context);
    /** null = pokazujemy aktualną wartość; tekst = użytkownik właśnie pisze */
    const [text, setText] = useState(null);
    const input = useRef(null);
    const pending = useRef(null);
    pending.current = text;

    const commit = () => {
        const raw = pending.current;
        pending.current = null;
        setText(null);
        if (raw === null) return;
        const number = parseFloat(String(raw).replace(",", "."));
        if (!Number.isFinite(number)) return;
        controller.setUserVolume(userId, context, number);
        controller.bump();
    };
    const commitRef = useRef(commit);
    commitRef.current = commit;

    useImperativeHandle(ref, () => ({
        focus: () => input.current?.focus(),
        blur: () => input.current?.blur(),
        activate: () => false
    }), []);
    // Menu zamknięte w trakcie pisania – zapisz to, co wpisano.
    useEffect(() => () => {
        if (pending.current !== null) commitRef.current();
    }, []);

    const defaultValue = Math.round(amplitudeToPerceptual(DEFAULT_AMPLITUDE[context] ?? 100));
    const reset = event => {
        event.stopPropagation();
        pending.current = null;
        setText(null);
        controller.resetUser(userId, context);
    };
    const shown = text ?? String(value);

    return (
        <div className="uv-exact" onClick={event => event.stopPropagation()}>
            <div className="uv-input">
                <input ref={input} type="text" inputMode="numeric" maxLength={5} value={shown}
                    aria-label={t("menu.exact")} title={t("menu.exactHint", {max: HARD_MAX})}
                    onChange={event => setText(event.target.value.replace(/[^\d.,]/g, ""))}
                    onFocus={event => event.target.select()}
                    onBlur={() => commitRef.current()}
                    onKeyDown={event => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            commitRef.current();
                        }
                        // Strzałki góra/dół zostawiamy menu (jak suwak Discorda), Esc zamyka menu.
                        if (!["Escape", "Tab", "ArrowUp", "ArrowDown"].includes(event.key)) event.stopPropagation();
                    }}/>
                <span className="uv-unit">%</span>
            </div>
            <span className="uv-db">{formatDecibels(text === null ? value : Number(text))}</span>
            <button type="button" className="uv-reset" title={t("menu.reset", {value: defaultValue})}
                aria-label={t("menu.reset", {value: defaultValue})}
                disabled={value === defaultValue && text === null}
                onMouseDown={event => event.stopPropagation()} onClick={reset}>
                <ResetIcon/>
            </button>
        </div>
    );
});

function ResetIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor"
                d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z"/>
        </svg>
    );
}
