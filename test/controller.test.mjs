// Tests for src/controller.js and src/overrides.js against a fake Discord voice engine
// (test/stubs/discord.js behaves like the client's MediaEngineStore + native connections). Run: npm test
import {check, close, done, load} from "./helpers.mjs";

const m = await load(`
export {VolumeController} from "./src/controller.js";
export {Overrides} from "./src/overrides.js";
export {fake} from "./test/stubs/discord.js";
export {testData, activePatches} from "./test/stubs/api.js";
export * as volume from "./src/volume.js";
`);
const {fake, volume} = m;
const gain = percent => volume.gainOf(percent);
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function makeSettings(values = {}) {
    const listeners = new Set();
    const state = {soundboardBoost: 100, outputBoost: 100, ...values};
    return {
        get: key => state[key],
        set(key, value) {
            state[key] = value;
            for (const listener of listeners) listener(state, key);
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        }
    };
}

/** Fresh fake Discord + plugin; `before` runs before start (e.g. an open call). */
function setup({settings = {}, before} = {}) {
    fake.reset();
    m.testData.clear();
    const context = before?.() ?? {};
    const overrides = new m.Overrides();
    const s = makeSettings(settings);
    const controller = new m.VolumeController(s, overrides);
    controller.start();
    return {controller, overrides, settings: s, ...context};
}

// 1. Boost in an open call.
{
    const {controller, overrides, call} = setup({before: () => ({call: fake.openConnection()})});
    controller.setUserVolume("alice", "default", 350);
    check(overrides.get("default", "alice") === 350, "350% is remembered by the plugin");
    check(close(volume.amplitudeToPerceptual(fake.volumes.default.alice), 200, 1e-6), "Discord itself keeps 200%");
    check(close(call.native.alice, gain(350)), "the call plays alice at 350% (×" + gain(350).toFixed(2) + ")");
    check(controller.getUserVolume("alice", "default") === 350, "getUserVolume shows 350%");

    controller.setUserVolume("alice", "default", 150);
    check(overrides.get("default", "alice") === null, "≤200% removes the plugin's entry");
    check(close(call.native.alice, gain(150)), "the call plays 150% through Discord's own value");
    check(controller.getUserVolume("alice", "default") === 150, "getUserVolume reads Discord's 150%");
    controller.stop();
}

// 2. A call that starts after the plugin – first connection is caught in engine.connect().
{
    const {controller} = setup();
    controller.setUserVolume("bob", "default", 400);
    const call = fake.openConnection();
    check(close(call.native.bob, gain(400)), "a call opened later gets 400%");
    const second = fake.openConnection();
    check(close(second.native.bob, gain(400)), "every later call too (prototype patch)");
    controller.stop();
    check(close(call.native.bob, gain(200)), "stop() puts the call back on Discord's 200%");
    check(m.activePatches.length === 0, "stop() removes every patch");
}

// 3. Account settings sync (no action) can't knock the boost down.
{
    const {controller, call} = setup({before: () => ({call: fake.openConnection()})});
    controller.setUserVolume("carol", "default", 300);
    fake.syncFromAccount("carol", volume.perceptualToAmplitude(200));
    check(close(call.native.carol, gain(300)), "settings sync re-applying 200% keeps 300%");
    controller.stop();
}

// 4. Volume changed elsewhere in Discord – in both dispatcher orders.
for (const subscribersFirst of [false, true]) {
    const label = subscribersFirst ? " (our listener first)" : " (store first)";
    const {controller, overrides, call} = setup({before: () => ({call: fake.openConnection()})});
    fake.subscribersFirst = subscribersFirst;
    controller.setUserVolume("dave", "default", 500);
    check(overrides.get("default", "dave") === 500, "500% saved" + label);
    const revision = controller.revision;
    fake.dispatch({type: "AUDIO_SET_LOCAL_VOLUME", userId: "dave", volume: volume.perceptualToAmplitude(80), context: "default"});
    await tick();
    check(overrides.get("default", "dave") === null, "another slider removes the boost" + label);
    check(close(call.native.dave, gain(80)), "and the call follows Discord's 80%" + label);
    check(controller.revision > revision, "the menu slider is told to refresh" + label);
    controller.stop();
}

// 5. Our own 200% action doesn't remove the boost.
{
    const {controller, overrides} = setup();
    controller.setUserVolume("erin", "default", 250);
    controller.setUserVolume("erin", "default", 260);
    check(overrides.get("default", "erin") === 260, "dragging between 250% and 260% keeps the entry");
    controller.stop();
}

// 6. Voice and stream are separate.
{
    const {controller, voice, stream} = setup({before: () => ({voice: fake.openConnection("default"), stream: fake.openConnection("stream")})});
    controller.setUserVolume("frank", "stream", 600);
    check(close(stream.native.frank, gain(600)), "stream gets 600%");
    check(voice.native.frank === undefined, "voice connection untouched");
    check(controller.getUserVolume("frank", "default") === 100, "voice volume still 100%");
    controller.resetUser("frank", "stream");
    check(fake.volumes.stream.frank === undefined && close(stream.native.frank, 0.18), "reset = Discord's default stream volume");
    controller.stop();
}

// 7. Entries from a previous session.
{
    fake.reset();
    m.testData.clear();
    m.testData.set("volumes", {default: {gina: 300, hank: 300}, stream: {}});
    fake.volumes.default.gina = volume.perceptualToAmplitude(200); // still at 200% → valid
    fake.volumes.default.hank = volume.perceptualToAmplitude(120); // changed while the plugin was off
    const call = fake.openConnection();
    const overrides = new m.Overrides();
    const controller = new m.VolumeController(makeSettings(), overrides);
    controller.start();
    check(overrides.get("default", "gina") === 300 && close(call.native.gina, gain(300)), "saved boost comes back on start");
    check(overrides.get("default", "hank") === null && close(call.native.hank, gain(120)), "stale boost is dropped");
    controller.stop();
}

// 8. Soundboard boost.
{
    const {controller, settings, call} = setup({before: () => ({call: fake.openConnection()})});
    const data = [new Float32Array([0.1, -0.3, 0.6])];
    const sound = {numberOfChannels: 1, sampleRate: 48000, length: 3, duration: 3 / 48000, getChannelData: i => data[i]};
    call.startSamplesLocalPlayback("x-1", sound, 0.8, () => {});
    check(call.samples[0].buffer === sound, "boost 100%: Discord's buffer as is");
    settings.set("soundboardBoost", 200);
    call.startSamplesLocalPlayback("x-1", sound, 0.8, () => {});
    const played = call.samples[1];
    check(played.buffer !== sound && close(played.buffer.getChannelData(0)[0], 0.1 * gain(200), 1e-6), "boost 200%: samples ×2");
    check(played.buffer.getChannelData(0)[2] === 1 && played.volume === 0.8, "clipped at 1, Discord's volume unchanged");
    call.startSamplesLocalPlayback("x-1", sound, 0.8, () => {});
    check(call.samples[2].buffer === played.buffer, "the boosted copy is cached");
    controller.stop();
}

// 9. Output boost.
{
    const {controller, settings} = setup({settings: {outputBoost: 100}});
    check(close(fake.engine.nativeOutput, 1), "output boost 100% changes nothing");
    settings.set("outputBoost", 300);
    check(close(fake.engine.nativeOutput, gain(300)), "output boost 300% applies right away");
    fake.outputVolume = 50;
    fake.engine.setOutputVolume(50);
    check(close(fake.engine.nativeOutput, 0.5 * gain(300)), "Discord's own output volume is multiplied");
    controller.stop();
    check(close(fake.engine.nativeOutput, 0.5), "stop() restores Discord's output volume");
}

// 10. Balance.
{
    const {controller} = setup();
    controller.setBalance("ivy", "default", -60);
    check(close(fake.pans.default.ivy.right, 0.4) && fake.pans.default.ivy.left === 1, "balance −60 = right channel at 40%");
    check(controller.getBalance("ivy", "default") === -60, "getBalance reads it back");
    controller.setBalance("ivy", "default", 3);
    check(fake.pans.default.ivy.left === 1 && fake.pans.default.ivy.right === 1, "near the middle snaps to center");
    controller.stop();
}

// 11. Overrides are saved.
{
    const {controller, overrides} = setup();
    controller.setUserVolume("jack", "default", 333);
    overrides.flush();
    check(m.testData.get("volumes")?.default?.jack === 333, "saved to plugin data");
    check(m.testData.get("names")?.jack === "User jack", "name remembered for the settings list");
    controller.setUserVolume("jack", "default", 100);
    overrides.flush();
    check(m.testData.get("volumes").default.jack === undefined && m.testData.get("names").jack === undefined, "removed entry is gone with its name");
    controller.stop();
}

done();
