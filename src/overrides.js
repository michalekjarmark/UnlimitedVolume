// Głośności powyżej 200% zapisane przez plugin: {default: {userId: %}, stream: {userId: %}}.
// Discord trzyma wtedy 200% (to idzie do ustawień konta i na inne urządzenia), a resztę dokłada
// patch połączenia głosowego (controller.js). Dzięki temu synchronizacja ustawień Discorda nie
// zbija głośności z powrotem – w przeciwieństwie do zapisywania >200% w samym Discordzie.
import {api} from "./api.js";
import {CONTEXTS} from "./discord.js";

const KEY = "volumes";
const NAMES_KEY = "names";

export class Overrides {
    /** @param {{load(key: string): any, save(key: string, value: any): void}} [storage] */
    constructor(storage = api.Data) {
        this.storage = storage;
        const saved = storage.load(KEY);
        this.values = Object.fromEntries(CONTEXTS.map(context => [context, {...(saved?.[context] ?? {})}]));
        const names = storage.load(NAMES_KEY);
        /** Ostatnio znana nazwa – żeby lista w ustawieniach miała co pokazać bez UserStore. */
        this.names = names && typeof names === "object" ? {...names} : {};
        this.listeners = new Set();
        this.saveTimer = null;
    }

    /** @returns {number|null} procenty albo null, gdy plugin nic nie dokłada */
    get(context, userId) {
        const value = this.values[context]?.[userId];
        return typeof value === "number" ? value : null;
    }

    /** @param {number|null} value procenty; null usuwa */
    set(context, userId, value, name = null) {
        const bucket = this.values[context];
        if (!bucket) return;
        const current = this.get(context, userId);
        if (value === null || value === undefined) {
            if (current === null) return;
            delete bucket[userId];
        }
        else {
            if (current === value && (!name || this.names[userId] === name)) return;
            bucket[userId] = value;
            if (name) this.names[userId] = name;
        }
        this.changed(context, userId);
    }

    /** @returns {{context: string, userId: string, value: number}[]} */
    entries() {
        return CONTEXTS.flatMap(context =>
            Object.entries(this.values[context]).map(([userId, value]) => ({context, userId, value})));
    }

    nameOf(userId) {
        return this.names[userId] ?? null;
    }

    changed(context, userId) {
        // Przeciąganie suwaka zmienia wartość wiele razy na sekundę – zapis na dysk po chwili spokoju.
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.flush(), 400);
        for (const listener of this.listeners) listener(context, userId);
    }

    flush() {
        if (this.saveTimer === null) return;
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
        // Nazwy tylko dla osób, które wciąż są na liście.
        const used = new Set(this.entries().map(entry => entry.userId));
        this.names = Object.fromEntries(Object.entries(this.names).filter(([id]) => used.has(id)));
        this.storage.save(KEY, this.values);
        this.storage.save(NAMES_KEY, this.names);
    }

    /** @param {(context: string, userId: string) => void} listener @returns {() => void} */
    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
}
