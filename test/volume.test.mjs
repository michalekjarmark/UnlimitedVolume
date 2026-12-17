// Tests for src/volume.js (Discord's volume scale, balance, sample boost). Run: npm test
import {check, close, done, load} from "./helpers.mjs";

const v = await load(`export * from "./src/volume.js";`);

// Discord's own functions, copied from the client (17.12.2026) only to compare results.
const discordToAmplitude = (e, t = 100) => {
    if (e === 0) return 0;
    const n = e / t;
    return (n < 1 ? Math.pow(n, 2.8) : Math.pow(10, (n - 1) * 6 / 20)) * t;
};
const discordToPerceptual = (e, t = 100) => {
    if (e === 0) return 0;
    const n = e / t;
    return (n < 1 ? Math.pow(n, 1 / 2.8) : 20 * Math.log10(n) / 6 + 1) * t;
};

let same = true;
for (let p = 0; p <= 1000; p += 7) {
    if (!close(v.perceptualToAmplitude(p), discordToAmplitude(p), 1e-9)) same = false;
    const a = discordToAmplitude(p);
    if (!close(v.amplitudeToPerceptual(a), discordToPerceptual(a), 1e-9)) same = false;
}
check(same, "conversion matches Discord's on 0–1000%");
check(close(v.perceptualToAmplitude(100), 100), "100% = amplitude 100");
check(close(v.gainOf(200), Math.pow(10, 6 / 20)), "200% = +6 dB (≈×2)");
check(close(v.gainOf(400), Math.pow(10, 18 / 20)), "400% = +18 dB (≈×8)");
check(Math.round(v.amplitudeToPerceptual(18)) === 54, "default stream volume (amplitude 18) shows as 54%");
check(close(v.amplitudeToPerceptual(v.perceptualToAmplitude(350)), 350, 1e-9), "round trip 350%");
check(v.perceptualToAmplitude(-5) === 0 && v.amplitudeToPerceptual(0) === 0, "zero and below are silence");

check(v.clampVolume("350.4") === 350, "clamp rounds");
check(v.clampVolume(5000) === v.HARD_MAX, "clamp caps at HARD_MAX");
check(v.clampVolume(-3) === 0, "clamp stops at 0");
check(Number.isNaN(v.clampVolume("abc")), "garbage is NaN");

const center = v.panFromBalance(0);
check(center.left === 1 && center.right === 1, "balance 0 = both channels full");
const right = v.panFromBalance(40);
check(close(right.left, 0.6) && right.right === 1, "balance +40 = left at 60%");
const left = v.panFromBalance(-100);
check(left.left === 1 && left.right === 0, "balance −100 = only left");
let roundTrip = true;
for (let b = -100; b <= 100; b += 5) if (v.balanceFromPan(v.panFromBalance(b)) !== b) roundTrip = false;
check(roundTrip, "balance survives a round trip");
check(v.balanceFromPan({left: 0.5, right: 0.25}) === -50, "any pan maps to a balance (quieter side relative to louder)");
check(v.balanceFromPan(undefined) === 0, "missing pan = center");

const source = [new Float32Array([0, 0.25, -0.5, 0.9]), new Float32Array([0.1, -0.1, 0.6, -0.6])];
const buffer = {numberOfChannels: 2, sampleRate: 48000, length: 4, duration: 4 / 48000, getChannelData: i => source[i]};
const boosted = v.boostSamples(buffer, 2);
check(boosted.numberOfChannels === 2 && boosted.sampleRate === 48000 && boosted.length === 4, "boosted buffer keeps the format");
check([...boosted.getChannelData(0)].join() === [0, 0.5, -1, 1].join(), "samples ×2, clipped to ±1");
check(close(boosted.getChannelData(1)[2], 1) && close(boosted.getChannelData(1)[0], 0.2, 1e-6), "second channel boosted too");
check(source[0][1] === 0.25, "original samples untouched (Discord caches them)");

done();
