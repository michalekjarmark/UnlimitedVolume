// JEDYNE miejsce, które zna wnętrze Discorda. Wszystko przez BdApi.Webpack (filtry po nazwach
// store'ów i właściwościach), nigdy po ID modułów. Nazwy sprawdzone w kodzie klienta 17.12.2026
// (web.2855cc471b54d119.js); w kliencie z BetterDiscordem NIEZWERYFIKOWANE – patrz TESTY.md.
const {Webpack} = BdApi;

/** Kontekst połączenia: zwykła rozmowa albo oglądany stream (Go Live). */
export const CONTEXTS = Object.freeze(["default", "stream"]);

const cache = new Map();
/** Szuka raz; pusty wynik też zapamiętujemy, żeby nie przeszukiwać webpacka w kółko. */
function once(key, find) {
    if (!cache.has(key)) {
        let value = null;
        try {
            value = find() ?? null;
        }
        catch {/* null */}
        cache.set(key, value);
    }
    return cache.get(key);
}

/** Do testów i przy stop() – moduły mogą się zmienić po aktualizacji Discorda. */
export function clearModuleCache() {
    cache.clear();
}

export const getMediaEngineStore = () => once("MediaEngineStore", () => Webpack.getStore("MediaEngineStore"));
const getUserStore = () => once("UserStore", () => Webpack.getStore("UserStore"));
const getLocaleStore = () => once("LocaleStore", () => Webpack.getStore("LocaleStore"));

/**
 * Akcje audio (eksport `default` z setLocalVolume, setLocalPan, toggleSelfMute…).
 * Połączenia głosowe też mają setLocalVolume/setLocalPan, ale nie są eksportowane, więc
 * toggleSelfMute wystarcza, żeby trafić w akcje.
 */
const getAudioActions = () => once("AudioActions",
    () => Webpack.getByKeys("setLocalVolume", "setLocalPan", "toggleSelfMute"));

/** Dyspozytor Flux – każdy store ma go w `_dispatcher`. */
export const getDispatcher = () => once("Dispatcher",
    () => getMediaEngineStore()?._dispatcher
        ?? Webpack.getByKeys("dispatch", "subscribe", "unsubscribe", {searchExports: true}));

/** Silnik głosu (natywny moduł w kliencie desktopowym): connect(), eachConnection(), setOutputVolume(). */
export function getMediaEngine() {
    try {
        return getMediaEngineStore()?.getMediaEngine?.() ?? null;
    }
    catch {
        return null;
    }
}

export function getLocalVolume(userId, context) {
    return getMediaEngineStore()?.getLocalVolume?.(userId, context) ?? null;
}

export function getLocalPan(userId, context) {
    return getMediaEngineStore()?.getLocalPan?.(userId, context) ?? {left: 1, right: 1};
}

export function getOutputVolume() {
    return getMediaEngineStore()?.getOutputVolume?.() ?? 100;
}

export function canSetVolume() {
    return typeof getAudioActions()?.setLocalVolume === "function";
}

export function canSetPan() {
    return typeof getAudioActions()?.setLocalPan === "function";
}

/** Zwykła akcja Discorda (zapisuje się też w synchronizowanych ustawieniach konta). */
export function dispatchLocalVolume(userId, amplitude, context) {
    getAudioActions().setLocalVolume(userId, amplitude, context);
}

export function dispatchLocalPan(userId, pan, context) {
    getAudioActions().setLocalPan(userId, pan.left, pan.right, context);
}

/** @returns {{id: string, name: string, avatar: string|null}} */
export function describeUser(userId) {
    let user = null;
    try {
        user = getUserStore()?.getUser?.(userId) ?? null;
    }
    catch {/* null */}
    let avatar = null;
    try {
        avatar = user?.getAvatarURL?.(null, 40) ?? null;
    }
    catch {/* null */}
    return {id: userId, name: user ? (user.globalName || user.username) : null, avatar};
}

export function getCurrentUserId() {
    try {
        return getUserStore()?.getCurrentUser?.()?.id ?? null;
    }
    catch {
        return null;
    }
}

/** Język Discorda, np. "pl" albo "en-US". */
export function getDiscordLocale() {
    try {
        const locale = getLocaleStore()?.locale;
        if (typeof locale === "string" && locale) return locale;
    }
    catch {/* zapas niżej */}
    return document.documentElement.lang || navigator.language || "en";
}

/**
 * Hak menu „Głośność użytkownika”: funkcja (userId, context = "default", onChange?) zwracająca
 * <MenuControlItem id="user-volume" control={(props, ref) => <MenuSliderControl …/>}/>.
 * Używają go menu użytkownika i streamu. Moduł ładuje się leniwie (z menu), więc czekamy.
 */
function isVolumeItemHook(value) {
    if (typeof value !== "function") return false;
    try {
        const source = Function.prototype.toString.call(value);
        return source.includes("\"user-volume\"") && source.includes("getLocalVolume");
    }
    catch {
        return false;
    }
}

function findHookKey(exports) {
    if (!exports || typeof exports !== "object") return null;
    try {
        return Object.keys(exports).find(key => isVolumeItemHook(exports[key])) ?? null;
    }
    catch {
        return null;
    }
}

/**
 * @param {AbortSignal} signal
 * @returns {Promise<[object, string]|null>} [eksporty modułu, klucz haka] – do Patcher.after
 */
export async function waitForVolumeItemHook(signal) {
    const exports = await Webpack.waitForModule(exported => findHookKey(exported) !== null,
        {defaultExport: false, signal});
    const key = findHookKey(exports);
    return key ? [exports, key] : null;
}
