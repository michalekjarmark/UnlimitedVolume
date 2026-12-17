// Stand-in for src/api.js in tests: in-memory Data, a Patcher that behaves like BdApi.Patcher.
export const PLUGIN_NAME = "UnlimitedVolume";

const data = new Map();
const active = [];

function patch(type, object, method, callback) {
    const original = object[method];
    const own = Object.prototype.hasOwnProperty.call(object, method);
    object[method] = function (...args) {
        if (type === "instead") return callback(this, args, original);
        if (type === "before") {
            callback(this, args);
            return original.apply(this, args);
        }
        const result = original.apply(this, args);
        const replaced = callback(this, args, result);
        return replaced === undefined ? result : replaced;
    };
    let done = false;
    const unpatch = () => {
        if (done) return;
        done = true;
        if (own) object[method] = original;
        else delete object[method];
        active.splice(active.indexOf(unpatch), 1);
    };
    active.push(unpatch);
    return unpatch;
}

export const api = {
    Logger: {info() {}, warn() {}, error() {}, log() {}},
    Data: {
        load: key => (data.has(key) ? structuredClone(data.get(key)) : undefined),
        save: (key, value) => data.set(key, structuredClone(value))
    },
    Patcher: {
        instead: (object, method, callback) => patch("instead", object, method, callback),
        after: (object, method, callback) => patch("after", object, method, callback),
        before: (object, method, callback) => patch("before", object, method, callback),
        unpatchAll: () => [...active].reverse().forEach(unpatch => unpatch())
    },
    UI: {showToast() {}, showNotice: () => () => {}}
};

export const testData = data;
export const activePatches = active;
