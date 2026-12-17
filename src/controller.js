// Serce pluginu. Jak to działa (kod klienta sprawdzony 17.12.2026):
//
// - Akcja setLocalVolume(userId, amplitude, context) → AUDIO_SET_LOCAL_VOLUME → MediaEngineStore
//   zapisuje wartość i woła connection.setLocalVolume(userId, amplitude) na każdym połączeniu
//   z danym kontekstem; to samo robi przy tworzeniu połączenia i po synchronizacji ustawień konta.
//   AudioSettingsManager zapisuje wartość w ustawieniach konta (synchronizowanych).
// - Plugin nie wpycha >200% do Discorda. Discord trzyma 200%, a my podmieniamy wartość dopiero
//   w connection.setLocalVolume (patch na prototypie klasy połączenia). Synchronizacja ustawień
//   nie ma więc czego „poprawiać”, a wyłączenie pluginu wraca do zwykłych 200%.
// - Klasa połączenia nie jest eksportowana: łapiemy pierwszy egzemplarz z engine.connect()
//   (albo z już otwartych połączeń) i patchujemy jego prototyp.
// - Soundboard innych osób gra natywny silnik: connection.startSamplesLocalPlayback(klucz,
//   AudioBuffer, głośność ≤ 1, callback). Głośności >1 nie da się podać, więc wzmacniamy próbki.
// - Głośność ogólna: engine.setOutputVolume(wartość ze store'a) → natywnie wartość / 100.
import {api} from "./api.js";
import * as discord from "./discord.js";
import {t} from "./i18n.js";
import {
    amplitudeToPerceptual, balanceFromPan, boostSamples, clampVolume, DEFAULT_AMPLITUDE, DISCORD_MAX,
    gainOf, panFromBalance, perceptualToAmplitude
} from "./volume.js";

const PEGGED = perceptualToAmplitude(DISCORD_MAX);
const isPegged = amplitude => Math.abs(amplitudeToPerceptual(amplitude) - DISCORD_MAX) < 1;

export class VolumeController {
    /**
     * @param {import("./settings.js").Settings} settings
     * @param {import("./overrides.js").Overrides} overrides
     */
    constructor(settings, overrides) {
        this.settings = settings;
        this.overrides = overrides;
        this.engine = null;
        /** prototypy (albo egzemplarze) połączeń, które już mają dany patch */
        this.volumePatched = new WeakSet();
        this.samplesPatched = new WeakSet();
        /** funkcje cofające nasze patche */
        this.unpatches = [];
        this.cleanups = [];
        /** AudioBuffer → {gain, data}: wzmocnione próbki (Discord trzyma bufory w cache, my też) */
        this.boosted = new WeakMap();
        /** Rośnie przy zmianie spoza suwaka (pole tekstowe, reset, akcja Discorda) – suwak się odświeża. */
        this.revision = 0;
        this.revisionListeners = new Set();
        this.onVolumeAction = this.onVolumeAction.bind(this);
    }

    start() {
        this.dropStale();

        const dispatcher = discord.getDispatcher();
        if (dispatcher?.subscribe) {
            dispatcher.subscribe("AUDIO_SET_LOCAL_VOLUME", this.onVolumeAction);
            this.cleanups.push(() => dispatcher.unsubscribe("AUDIO_SET_LOCAL_VOLUME", this.onVolumeAction));
        }
        else api.Logger.warn(t("log.noDispatcher"));

        this.patchEngine();
        this.cleanups.push(this.settings.subscribe((_values, key) => {
            if (key === "outputBoost") this.applyOutput();
        }));
    }

    stop() {
        for (const cleanup of this.cleanups.splice(0)) cleanup();
        for (const unpatch of this.unpatches.splice(0)) unpatch();
        this.volumePatched = new WeakSet();
        this.samplesPatched = new WeakSet();
        // Bez patchy połączenia dostają z powrotem wartości Discorda (≤ 200%).
        this.reapplyAll();
        this.applyOutput();
        this.engine = null;
        this.revisionListeners.clear();
    }

    // ---- głośność użytkowników i streamów ----

    /** Procenty, które naprawdę słychać (z pluginu albo z Discorda). */
    getUserVolume(userId, context) {
        const override = this.overrides.get(context, userId);
        if (override !== null) return override;
        const amplitude = discord.getLocalVolume(userId, context) ?? DEFAULT_AMPLITUDE[context] ?? 100;
        return Math.round(amplitudeToPerceptual(amplitude));
    }

    /** @param {number} value procenty; powyżej 200 zapamiętuje plugin, Discord dostaje 200 */
    setUserVolume(userId, context, value) {
        const volume = clampVolume(value);
        if (Number.isNaN(volume)) return;
        const boosted = volume > DISCORD_MAX;
        this.overrides.set(context, userId, boosted ? volume : null,
            boosted ? discord.describeUser(userId).name : null);
        // Przy >200% Discord dostaje 200%; onVolumeAction rozpozna tę wartość i zostawi nasz wpis.
        discord.dispatchLocalVolume(userId, boosted ? PEGGED : perceptualToAmplitude(volume), context);
        // Discord i tak woła połączenia przy każdej akcji, ale nie polegamy na tym.
        if (boosted) this.reapply(userId, context);
    }

    /** Domyślna głośność Discorda (100% dla osoby, ~54% dla streamu). */
    resetUser(userId, context) {
        this.overrides.set(context, userId, null);
        discord.dispatchLocalVolume(userId, DEFAULT_AMPLITUDE[context] ?? 100, context);
        this.bump();
    }

    /** Zmiana głośności poza pluginem (inny suwak, RPC) – nasz wpis przestaje obowiązywać. */
    onVolumeAction(action) {
        const {userId, context = "default", volume} = action ?? {};
        if (!userId || this.overrides.get(context, userId) === null) return;
        if (isPegged(volume)) return; // nasze 200% (albo ktoś ustawił dokładnie 200% – zostawiamy)
        this.overrides.set(context, userId, null);
        this.bump();
        // Kolejność obsługi w dyspozytorze nie jest pewna – po akcji wymuszamy wartość Discorda.
        queueMicrotask(() => this.reapply(userId, context));
    }

    /**
     * Przy starcie: wpis, którego Discord już nie trzyma na 200% (zmieniony, gdy plugin był
     * wyłączony), jest nieaktualny.
     */
    dropStale() {
        for (const {context, userId} of this.overrides.entries()) {
            const amplitude = discord.getLocalVolume(userId, context);
            if (amplitude !== null && !isPegged(amplitude)) {
                api.Logger.info(t("log.staleOverride", {user: userId, context}));
                this.overrides.set(context, userId, null);
            }
        }
    }

    // ---- balans ----

    getBalance(userId, context) {
        return balanceFromPan(discord.getLocalPan(userId, context));
    }

    setBalance(userId, context, value) {
        // Mała strefa wokół środka, żeby łatwo było wrócić dokładnie na środek.
        const balance = Math.abs(value) < 4 ? 0 : value;
        discord.dispatchLocalPan(userId, panFromBalance(balance), context);
    }

    // ---- silnik głosu ----

    patchEngine() {
        const engine = discord.getMediaEngine();
        if (!engine) {
            api.Logger.warn(t("log.noEngine"));
            return;
        }
        this.engine = engine;
        if (typeof engine.connect === "function") {
            this.unpatches.push(api.Patcher.after(engine, "connect", (_self, _args, connection) => {
                this.patchConnection(connection);
            }));
        }
        else api.Logger.warn(t("log.noConnect"));
        engine.eachConnection?.(connection => this.patchConnection(connection));

        if (typeof engine.setOutputVolume === "function") {
            this.unpatches.push(api.Patcher.instead(engine, "setOutputVolume", (self, args, original) => {
                const [volume, ...rest] = args;
                return original.call(self, typeof volume === "number" ? volume * this.outputGain() : volume, ...rest);
            }));
            this.applyOutput();
        }
    }

    patchConnection(connection) {
        if (!connection || typeof connection !== "object") return;
        // Metoda klasy siedzi w prototypie; gdyby była polem egzemplarza – patchujemy egzemplarz.
        const targetFor = name => (Object.prototype.hasOwnProperty.call(connection, name)
            ? connection
            : Object.getPrototypeOf(connection));
        let patched = false;

        const volumeTarget = targetFor("setLocalVolume");
        if (typeof volumeTarget?.setLocalVolume === "function" && !this.volumePatched.has(volumeTarget)) {
            this.volumePatched.add(volumeTarget);
            this.unpatches.push(api.Patcher.instead(volumeTarget, "setLocalVolume", (self, args, original) => {
                const [userId, volume, ...rest] = args;
                return original.call(self, userId, this.effectiveVolume(self?.context, userId, volume), ...rest);
            }));
            patched = true;
        }

        const samplesTarget = targetFor("startSamplesLocalPlayback");
        if (typeof samplesTarget?.startSamplesLocalPlayback === "function" && !this.samplesPatched.has(samplesTarget)) {
            this.samplesPatched.add(samplesTarget);
            this.unpatches.push(api.Patcher.instead(samplesTarget, "startSamplesLocalPlayback", (self, args, original) => {
                const [key, buffer, ...rest] = args;
                return original.call(self, key, this.boostSound(buffer), ...rest);
            }));
            patched = true;
        }

        if (patched) {
            api.Logger.info(t("log.connectionPatched"));
            // Połączenia otwarte przed patchem mają jeszcze wartości Discorda.
            this.reapplyAll();
        }
    }

    /** Wartość dla natywnego połączenia: nasza (>200%) albo ta od Discorda. */
    effectiveVolume(context, userId, amplitude) {
        const override = this.overrides.get(context ?? "default", userId);
        return override === null ? amplitude : perceptualToAmplitude(override);
    }

    reapply(userId, context) {
        if (!this.engine?.eachConnection) return;
        const amplitude = discord.getLocalVolume(userId, context);
        if (amplitude === null) return;
        try {
            this.engine.eachConnection(connection => connection.setLocalVolume?.(userId, amplitude), context);
        }
        catch (error) {
            api.Logger.warn(t("log.reapplyFailed"), error);
        }
    }

    reapplyAll() {
        for (const {context, userId} of this.overrides.entries()) this.reapply(userId, context);
    }

    // ---- soundboard i głośność ogólna ----

    boostSound(buffer) {
        const gain = gainOf(this.settings.get("soundboardBoost"));
        if (!(gain > 1.001) || !buffer || typeof buffer !== "object" || typeof buffer.getChannelData !== "function") {
            return buffer;
        }
        const cached = this.boosted.get(buffer);
        if (cached?.gain === gain) return cached.data;
        const data = boostSamples(buffer, gain);
        this.boosted.set(buffer, {gain, data});
        return data;
    }

    outputGain() {
        return gainOf(this.settings.get("outputBoost"));
    }

    applyOutput() {
        try {
            this.engine?.setOutputVolume?.(discord.getOutputVolume());
        }
        catch (error) {
            api.Logger.warn(t("log.outputFailed"), error);
        }
    }

    // ---- odświeżanie suwaka ----

    bump() {
        this.revision++;
        for (const listener of this.revisionListeners) listener(this.revision);
    }

    /** @returns {() => void} */
    subscribeRevision(listener) {
        this.revisionListeners.add(listener);
        return () => this.revisionListeners.delete(listener);
    }
}
