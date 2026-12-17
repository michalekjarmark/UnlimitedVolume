// Czysta matematyka głośności (bez Discorda), testowana w test/volume.test.mjs.
//
// Skala Discorda (sprawdzona w kodzie klienta 17.12.2026, moduł z amplitudeToPerceptual):
// - „perceptual” = procenty na suwaku (100% = bez zmian),
// - „amplitude” = wartość w MediaEngineStore i w połączeniu głosowym (100 = bez zmian,
//   natywny moduł dostaje amplitude / 100 jako mnożnik).
// Poniżej 100% amplitude = 100 · (p/100)^2,8; powyżej 100% każde kolejne +100% to +6 dB (×2).
// Czyli 200% = ×2, 300% = ×4, 400% = ×8 itd.

/** Najwyższa wartość suwaka Discorda (w kliencie desktopowym). */
export const DISCORD_MAX = 200;
/** Górna granica w pluginie: 1000% = +54 dB (×500), dalej to już tylko przester. */
export const HARD_MAX = 1000;
/** Domyślna amplituda w Discordzie: użytkownik 100 (= 100%), stream 18 (≈ 54%). */
export const DEFAULT_AMPLITUDE = Object.freeze({default: 100, stream: 18});

/** @param {number} perceptual procenty jak na suwaku Discorda */
export function perceptualToAmplitude(perceptual) {
    if (!(perceptual > 0)) return 0;
    const ratio = perceptual / 100;
    return 100 * (ratio < 1 ? Math.pow(ratio, 2.8) : Math.pow(10, (ratio - 1) * 6 / 20));
}

/** @param {number} amplitude wartość jak w MediaEngineStore */
export function amplitudeToPerceptual(amplitude) {
    if (!(amplitude > 0)) return 0;
    const ratio = amplitude / 100;
    return 100 * (ratio < 1 ? Math.pow(ratio, 1 / 2.8) : 20 * Math.log10(ratio) / 6 + 1);
}

/** Mnożnik sygnału dla procentów (100% → 1, 200% → ≈2). */
export function gainOf(perceptual) {
    return perceptualToAmplitude(perceptual) / 100;
}

/** Zaokrąglone procenty w granicach 0–HARD_MAX; NaN dla śmieci. */
export function clampVolume(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return NaN;
    return Math.min(HARD_MAX, Math.max(0, Math.round(number)));
}

/**
 * Balans −100 (tylko lewo) … 0 (środek) … 100 (tylko prawo) → pan Discorda {left, right} (0–1),
 * jak w AUDIO_SET_LOCAL_PAN; środek = {left: 1, right: 1}.
 */
export function panFromBalance(balance) {
    const b = Math.max(-100, Math.min(100, Math.round(Number(balance) || 0)));
    return {left: b > 0 ? 1 - b / 100 : 1, right: b < 0 ? 1 + b / 100 : 1};
}

/** Odwrotność panFromBalance (dowolny pan sprowadza do jednej liczby). */
export function balanceFromPan(pan) {
    const left = Number(pan?.left ?? 1);
    const right = Number(pan?.right ?? 1);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return 0;
    const loudest = Math.max(left, right);
    if (loudest <= 0) return 0;
    // Głośniejszy kanał traktujemy jako 1, cichszy mówi, jak daleko w drugą stronę.
    return Math.round(100 * (right - left) / loudest);
}

/**
 * Kopia próbek AudioBuffera pomnożona przez gain, z obcięciem do ±1 (twardy limiter).
 * Zwraca obiekt z tym, czego używa połączenie Discorda w startSamplesLocalPlayback:
 * numberOfChannels, sampleRate, length, duration, getChannelData(i).
 */
export function boostSamples(buffer, gain) {
    const channels = [];
    for (let i = 0; i < buffer.numberOfChannels; i++) {
        const source = buffer.getChannelData(i);
        const out = new Float32Array(source.length);
        for (let j = 0; j < source.length; j++) {
            const value = source[j] * gain;
            out[j] = value > 1 ? 1 : value < -1 ? -1 : value;
        }
        channels.push(out);
    }
    return {
        numberOfChannels: buffer.numberOfChannels,
        sampleRate: buffer.sampleRate,
        length: buffer.length,
        duration: buffer.duration,
        getChannelData: i => channels[i]
    };
}
