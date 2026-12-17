import {api} from "./api.js";

export const DEFAULTS = Object.freeze({
    /** Koniec suwaka głośności w menu użytkownika/streamu (%). Wpisać można więcej, do HARD_MAX. */
    sliderMax: 400,
    /** Suwak balansu (lewo/prawo) w menu użytkownika. */
    showBalance: true,
    /** Dodatkowe wzmocnienie dźwięków z soundboardu (%; 100 = bez zmian). */
    soundboardBoost: 100,
    /** Dodatkowe wzmocnienie całego dźwięku z Discorda (%; 100 = bez zmian). Eksperymentalne. */
    outputBoost: 100,
    /** "auto" = jak język Discorda (polski dla polskiego, w innych przypadkach angielski), "en", "pl" */
    language: "auto",
    /** Sprawdzanie nowej wersji na GitHubie (instalacja tylko po kliknięciu) – patrz updater.js. */
    checkUpdates: true
});

export class Settings {
    constructor() {
        const saved = api.Data.load("settings");
        this.values = {...DEFAULTS, ...(saved && typeof saved === "object" ? saved : {})};
        this.listeners = new Set();
        this.saveTimer = null;
    }

    get(key) {
        return this.values[key];
    }

    set(key, value) {
        if (!(key in DEFAULTS) || this.values[key] === value) return;
        this.values = {...this.values, [key]: value};
        // Suwak wywołuje onChange przy każdym kroku – zapisujemy na dysk dopiero po chwili spokoju.
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.flush(), 400);
        for (const listener of this.listeners) listener(this.values, key);
    }

    /** Zapisuje od razu, jeśli czeka zmiana (wołane przy stop()). */
    flush() {
        if (this.saveTimer === null) return;
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
        api.Data.save("settings", this.values);
    }

    /** @returns {() => void} funkcja wypisująca */
    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
}
