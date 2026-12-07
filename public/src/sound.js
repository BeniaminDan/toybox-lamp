import { clamp } from "./maths.js";

const SCALE = [392, 440, 523, 587, 659]; // G major pentatonic, from G4
const SILENT = 0.0001; // the quietest a sound gets: a fade can't start or end at exactly 0
const VOICES = 6; // chimes at once, so a busy village doesn't turn into a wall of notes

// Every sound in the toy, all made on the fly. Nothing plays until sound is switched on.
// `where` is how far across the screen something happened (0 to 1) and `near` how close
// it is to you (0 to 1), so far-off things are quieter.
export class LampSound {
    #audio = null;
    #master = null;
    #wind = null; // the storm loop: noise through a filter, louder while it blows
    #voices = 0;
    #noiseBuffer = null;
    on = false;

    constructor() {
        document.addEventListener("visibilitychange", () => this.#pause(document.hidden));
    }

    set(on) {
        this.on = on;
        if (on) this.#ready();
        else this.#audio?.suspend();
    }

    // Browsers only start audio after a tap or a click, so the first one wakes it up.
    wake() {
        this.#ready();
    }

    #pause(hidden) {
        if (!this.#audio) return;
        if (hidden) this.#audio.suspend();
        else if (this.on) this.#audio.resume();
    }

    #ready() {
        if (!this.on) return null;
        try {
            if (!this.#audio) {
                this.#audio = new AudioContext();
                this.#master = this.#audio.createGain();
                this.#master.gain.value = 0.8;
                this.#master.connect(this.#audio.destination);
                this.#wind = this.#makeWind();
            }
            if (this.#audio.state === "suspended") this.#audio.resume();
            return this.#audio;
        } catch {
            return null;
        }
    }

    // A gain for one sound, placed left or right by where it happened.
    #out(where, at) {
        const audio = this.#audio;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(SILENT, at);
        const pan = audio.createStereoPanner();
        pan.pan.value = clamp(where * 2 - 1, -1, 1) * 0.7;
        gain.connect(pan).connect(this.#master);
        return gain;
    }

    #filter(type, frequency, q) {
        const f = this.#audio.createBiquadFilter();
        f.type = type;
        f.frequency.value = frequency;
        f.Q.value = q;
        return f;
    }

    // Three seconds of hiss, made once and shared by every sound that needs it.
    get #noise() {
        if (!this.#noiseBuffer) {
            const audio = this.#audio;
            this.#noiseBuffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
            const data = this.#noiseBuffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        return this.#noiseBuffer;
    }

    // A soft bell-like note: a sine with a few quiet partials above, ringing out.
    #chime(freq, at, loud, where, long) {
        const gain = this.#out(where, at);
        for (const [mult, level] of [
            [1, 1],
            [2, 0.25],
            [3.01, 0.08],
        ]) {
            const tone = this.#audio.createOscillator();
            tone.frequency.value = freq * mult;
            const mix = this.#audio.createGain();
            mix.gain.value = level;
            tone.connect(mix).connect(gain);
            tone.start(at);
            tone.stop(at + long + 0.05);
        }
        gain.gain.exponentialRampToValueAtTime(Math.max(loud, SILENT), at + 0.01);
        gain.gain.exponentialRampToValueAtTime(SILENT, at + long);
        this.#voices++;
        setTimeout(() => this.#voices--, (long + 0.1) * 1000);
    }

    #makeWind() {
        const audio = this.#audio;
        const source = audio.createBufferSource();
        source.buffer = this.#noise;
        source.loop = true;
        const shape = this.#filter("bandpass", 1200, 0.6);
        const gain = audio.createGain();
        gain.gain.value = 0;
        source.connect(shape).connect(gain).connect(this.#master);
        source.start();
        return { shape, gain, kind: "" };
    }

    // The light passed on: one chime, a step higher for each link further down the line.
    // Yours ring a little louder and longer.
    share(line, where, near, mine) {
        const audio = this.#ready();
        if (!audio || this.#voices >= VOICES) return;
        const step = Math.max(0, line - 1);
        const freq = Math.min(SCALE[step % SCALE.length] * 2 ** Math.floor(step / SCALE.length), 2100);
        this.#chime(freq, audio.currentTime + 0.01, (mine ? 0.12 : 0.07) * near, where, mine ? 1.6 : 1.1);
    }

    // Your lantern raised: a soft rising shimmer.
    raise() {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        [784, 988, 1175, 1568].forEach((freq, k) => this.#chime(freq, t + k * 0.09, 0.05, 0.5, 1.2));
    }

    // Someone sent far away: a little upward glide.
    sent(where) {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.01;
        const tone = audio.createOscillator();
        tone.frequency.setValueAtTime(523, t);
        tone.frequency.exponentialRampToValueAtTime(1047, t + 0.35);
        const gain = this.#out(where, t);
        tone.connect(gain);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(SILENT, t + 0.6);
        tone.start(t);
        tone.stop(t + 0.62);
    }

    // A new church: its bell rings twice. The low hum rings on longest.
    church(where, near) {
        const audio = this.#ready();
        if (!audio) return;
        for (let stroke = 0; stroke < 2; stroke++) {
            const at = audio.currentTime + 0.02 + stroke * 1.7;
            for (const [mult, level, long] of [
                [0.5, 0.5, 4],
                [1, 1, 3],
                [1.19, 0.5, 2.2],
                [1.5, 0.3, 1.8],
                [2, 0.4, 1.5],
                [2.52, 0.15, 1],
            ]) {
                const tone = audio.createOscillator();
                tone.frequency.value = 330 * mult;
                const gain = this.#out(where, at);
                tone.connect(gain);
                gain.gain.exponentialRampToValueAtTime(Math.max(0.07 * level * near, SILENT), at + 0.005);
                gain.gain.exponentialRampToValueAtTime(SILENT, at + long);
                tone.start(at);
                tone.stop(at + long + 0.05);
            }
        }
    }

    // A nation reached: a slow warm chord, played upwards.
    reached() {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.05;
        [392, 494, 587, 784].forEach((freq, k) => this.#chime(freq, t + k * 0.14, 0.07, 0.3 + k * 0.13, 2.6));
    }

    // The dawn: a slow, swelling chord that rings on.
    dawn() {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.05;
        for (const [freq, delay] of [
            [196, 0],
            [294, 0.6],
            [392, 1.2],
            [494, 1.8],
            [587, 2.4],
        ]) {
            const at = t + delay;
            const tone = audio.createOscillator();
            tone.frequency.value = freq;
            const gain = this.#out(0.5, at);
            tone.connect(gain);
            gain.gain.exponentialRampToValueAtTime(0.04, at + 2.5);
            gain.gain.setValueAtTime(0.04, at + 5);
            gain.gain.exponentialRampToValueAtTime(SILENT, at + 9);
            tone.start(at);
            tone.stop(at + 9.1);
        }
    }

    // A new badge: four quick rising notes.
    badge() {
        const audio = this.#ready();
        if (!audio) return;
        const t = audio.currentTime + 0.02;
        [784, 988, 1175, 1568].forEach((freq, k) => this.#chime(freq, t + k * 0.07, 0.07, 0.5, 0.7));
    }

    // One snap from a fire near you.
    crackle(where, near) {
        const audio = this.#ready();
        if (!audio || near <= 0) return;
        const t = audio.currentTime + 0.01;
        const long = 0.02 + Math.random() * 0.04;
        const snap = audio.createBufferSource();
        snap.buffer = this.#noise;
        const gain = this.#out(where, t);
        snap.connect(this.#filter("bandpass", 1500 + Math.random() * 2500, 1.5)).connect(gain);
        gain.gain.exponentialRampToValueAtTime((0.04 + Math.random() * 0.08) * near, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(SILENT, t + long);
        snap.start(t, Math.random() * 2, long);
    }

    // The weather where you are, called every frame: rain hisses, dust roars low, snow
    // whispers. `amount` is from 0 to 1.
    weather(kind, amount) {
        if (!this.#audio || !this.on) return;
        const wind = this.#wind;
        const now = this.#audio.currentTime;
        if (wind.kind !== kind) {
            wind.kind = kind;
            const [frequency, q] = { rain: [2600, 0.4], dust: [420, 0.8], snow: [700, 1.2] }[kind];
            wind.shape.frequency.setTargetAtTime(frequency, now, 0.3);
            wind.shape.Q.setTargetAtTime(q, now, 0.3);
        }
        const level = { rain: 0.3, dust: 0.38, snow: 0.16 }[kind] * amount;
        wind.gain.gain.setTargetAtTime(level, now, 0.4);
    }
}
