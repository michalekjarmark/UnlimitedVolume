// Stand-in for src/discord.js in tests. Mimics what Discord's client does (checked 17.12.2026):
// MediaEngineStore keeps amplitudes per context, AUDIO_SET_LOCAL_VOLUME updates the store and calls
// connection.setLocalVolume on every connection of that context; a native connection divides by 100.
export const CONTEXTS = Object.freeze(["default", "stream"]);
const DEFAULTS = {default: 100, stream: 18};

class FakeConnection {
    constructor(context) {
        this.context = context;
        /** what the native module received: user → gain */
        this.native = {};
        this.samples = [];
    }

    setLocalVolume(userId, amplitude) {
        this.native[userId] = amplitude / 100;
    }

    startSamplesLocalPlayback(key, buffer, volume, callback) {
        this.samples.push({key, buffer, volume});
        callback?.(0, "");
    }
}

class FakeEngine {
    constructor() {
        this.connections = new Set();
        this.nativeOutput = 1;
    }

    connect(context) {
        const connection = new FakeConnection(context);
        this.connections.add(connection);
        return connection;
    }

    eachConnection(callback, context) {
        this.connections.forEach(connection => {
            if (context == null || connection.context === context) callback(connection);
        });
    }

    setOutputVolume(volume) {
        this.nativeOutput = volume / 100;
    }
}

export const fake = {
    volumes: {default: {}, stream: {}},
    pans: {default: {}, stream: {}},
    outputVolume: 100,
    subscribers: new Map(),
    /** true = our dispatcher subscription runs before the store (order isn't guaranteed in Discord) */
    subscribersFirst: false,
    engine: new FakeEngine(),
    reset() {
        this.volumes = {default: {}, stream: {}};
        this.pans = {default: {}, stream: {}};
        this.outputVolume = 100;
        this.subscribers = new Map();
        this.subscribersFirst = false;
        this.engine = new FakeEngine();
    },
    /** Like Discord opening a call: connect, then apply stored volumes. */
    openConnection(context = "default") {
        const connection = this.engine.connect(context);
        for (const [userId, amplitude] of Object.entries(this.volumes[context])) connection.setLocalVolume(userId, amplitude);
        return connection;
    },
    dispatch(action) {
        const notify = () => {
            for (const callback of this.subscribers.get(action.type) ?? []) callback(action);
        };
        if (this.subscribersFirst) notify();
        if (action.type === "AUDIO_SET_LOCAL_VOLUME") {
            const {userId, volume, context} = action;
            if (volume === DEFAULTS[context]) delete this.volumes[context][userId];
            else this.volumes[context][userId] = volume;
            this.engine.eachConnection(connection => connection.setLocalVolume(userId, volume), context);
        }
        if (!this.subscribersFirst) notify();
    },
    /** Account settings sync: the store and connections get a value without an action (like Discord). */
    syncFromAccount(userId, amplitude, context = "default") {
        this.volumes[context][userId] = amplitude;
        this.engine.eachConnection(connection => connection.setLocalVolume(userId, amplitude), context);
    }
};

export const clearModuleCache = () => {};
export const getMediaEngineStore = () => null;
export const getMediaEngine = () => fake.engine;
export const getDispatcher = () => ({
    subscribe(type, callback) {
        if (!fake.subscribers.has(type)) fake.subscribers.set(type, new Set());
        fake.subscribers.get(type).add(callback);
    },
    unsubscribe(type, callback) {
        fake.subscribers.get(type)?.delete(callback);
    }
});
export const getLocalVolume = (userId, context) => fake.volumes[context]?.[userId] ?? DEFAULTS[context];
export const getLocalPan = (userId, context) => fake.pans[context]?.[userId] ?? {left: 1, right: 1};
export const getOutputVolume = () => fake.outputVolume;
export const canSetVolume = () => true;
export const canSetPan = () => true;
export const dispatchLocalVolume = (userId, amplitude, context) =>
    fake.dispatch({type: "AUDIO_SET_LOCAL_VOLUME", userId, volume: amplitude, context});
export const dispatchLocalPan = (userId, pan, context) => {
    fake.pans[context][userId] = pan;
};
export const describeUser = userId => ({id: userId, name: `User ${userId}`, avatar: null});
export const getCurrentUserId = () => "me";
export const getDiscordLocale = () => "en";
export const waitForVolumeItemHook = async () => null;
