// Tłumaczenia: angielski domyślnie, polski dodatkowo. Ustawienie „language”: "auto" (jak Discord:
// polski dla polskiego, w innych przypadkach angielski), "en" albo "pl". Język sprawdzamy przy każdym
// t(), więc zmiana działa od następnego renderu, bez przeładowania pluginu.
import {getDiscordLocale} from "./discord.js";
import en from "./locales/en.js";
import pl from "./locales/pl.js";

export const LANGUAGES = Object.freeze({en, pl});

/** @type {{get(key: string): any}|null} */
let settings = null;

/** @param {{get(key: string): any}|null} source ustawienia pluginu (null przy stop) */
export function initI18n(source) {
    settings = source;
}

/** @returns {"en"|"pl"} */
export function getLanguage() {
    const chosen = settings?.get("language");
    if (chosen && chosen !== "auto" && LANGUAGES[chosen]) return chosen;
    return String(getDiscordLocale() ?? "").toLowerCase().startsWith("pl") ? "pl" : "en";
}

/**
 * @param {string} key klucz z src/locales/en.js
 * @param {Record<string, string|number>} [params] wartości dla {nazwa}
 */
export function t(key, params) {
    const text = LANGUAGES[getLanguage()][key] ?? en[key] ?? key;
    return params ? text.replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match)) : text;
}
