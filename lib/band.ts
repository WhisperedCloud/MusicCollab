// A small live band for the home page. Each part is a loop in the same key and tempo, so any mix of them fits.
export type Part = "vocals" | "guitar" | "piano" | "drums" | "tabla";
// Which of the three players is on each part (0, 1 or 2)
export type Styles = Partial<Record<Part, number>>;
export const STEP = 60 / 92 / 4; // sixteenth notes at 92 beats per minute
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 64]]; // Am7, Fmaj7, Cmaj7, G6
// One note a beat; 0 lets the last one ring. One melody for each singer.
const MELODIES = [
    [64, 0, 62, 60, 62, 0, 57, 0, 55, 57, 60, 0, 62, 0, 59, 0],
    [76, 0, 74, 72, 74, 0, 69, 0, 67, 69, 72, 0, 74, 0, 71, 0],
    [69, 0, 0, 0, 72, 0, 0, 0, 67, 0, 0, 0, 71, 0, 0, 0],
];
// The low and high strokes of each tabla player, by sixteenth note
const TABLA = [[[0, 6, 8], [2, 3, 5, 10, 11, 13, 14]], [[0, 8, 11], [1, 2, 3, 4, 5, 6, 9, 10, 12, 13, 14, 15]], [[0, 10], [4, 12]]];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
export class Band {
    context = new AudioContext();
    master = this.context.createDynamicsCompressor();
    noise: AudioBuffer;
    step = 0;
    nextTime = 0;
    timer: ReturnType<typeof setInterval> | undefined;
    playing = new Set<Part>();
    styles: Styles = {};
    constructor() {
        const volume = this.context.createGain();
        volume.gain.value = 0.7;
        this.master.connect(volume).connect(this.context.destination);
        this.noise = this.context.createBuffer(1, this.context.sampleRate / 4, this.context.sampleRate);
        this.noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
    }
    set(parts: Part[], styles: Styles = {}) {
        this.styles = styles;
        this.playing = new Set(parts);
        if (parts.length === 0) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        else if (!this.timer) {
            this.context.resume();
            this.step = 0;
            this.nextTime = this.context.currentTime + 0.05;
            this.timer = setInterval(() => this.schedule(), 40);
        }
    }
    // How far through the four-bar loop the music is, from 0 to 1
    position() {
        const step = this.step - (this.nextTime - this.context.currentTime) / STEP;
        return (Math.max(0, step) % 64) / 64;
    }
    close() {
        clearInterval(this.timer);
        this.context.close();
    }
    // Queue every note due in the next moment, so timing stays exact
    schedule() {
        // After a pause (such as a hidden tab), carry on from now instead of rushing to catch up
        if (this.nextTime < this.context.currentTime - 0.2)
            this.nextTime = this.context.currentTime + 0.05;
        while (this.nextTime < this.context.currentTime + 0.15) {
            const beat = this.step % 16;
            const bar = Math.floor(this.step / 16);
            const chord = CHORDS[bar % 4];
            const at = this.nextTime;
            if (this.playing.has("drums")) {
                const style = this.styles.drums ?? 0;
                if (style === 0 ? [0, 7, 10].includes(beat) : beat === 0)
                    this.drum(at, 120, 42, 0.32, style === 1 ? 0.45 : 0.9);
                if (style === 0 ? beat === 4 || beat === 12 : style === 2 && beat === 8)
                    this.hit(at, 1800, style === 2 ? 0.3 : 0.16, 0.45);
                if (style === 1 ? beat % 4 !== 2 : beat % (style === 2 ? 4 : 2) === 0)
                    this.hit(at, style === 1 ? 3500 : 8000, style === 1 ? 0.11 : 0.04, style === 1 ? 0.09 : beat % 4 ? 0.2 : 0.12);
            }
            if (this.playing.has("tabla")) {
                const [low, high] = TABLA[this.styles.tabla ?? 0];
                if (low.includes(beat))
                    this.drum(at, 95, 140, 0.4, 0.5);
                if (high.includes(beat))
                    this.drum(at, 392, 385, beat % 2 ? 0.09 : 0.2, 0.3);
            }
            if (this.playing.has("piano")) {
                const style = this.styles.piano ?? 0;
                if (style === 0 && [0, 6, 11].includes(beat))
                    chord.forEach((n) => this.note(at, hz(n), "triangle", 0.9, 0.11, 2200));
                if (style === 1)
                    this.note(at, hz(chord[[0, 1, 2, 3, 2, 1, 2, 3][beat % 8]] + 12), "triangle", 0.5, 0.13, 2600);
                if (style === 2 && (beat === 0 || beat === 10))
                    (beat ? [chord[3] + 12] : [chord[0], chord[2]]).forEach((n) => this.note(at, hz(n), "triangle", 2.2, 0.16, 2000));
            }
            if (this.playing.has("guitar") && beat % 2 === 0)
                this.note(at, hz(chord[[0, 2, 1, 3, 2, 1, 3, 2][beat / 2]] + (beat % 8 ? 0 : -12)), "sawtooth", 0.55, 0.13, 1500);
            if (this.playing.has("vocals") && beat % 4 === 0) {
                const style = this.styles.vocals ?? 0;
                const note = MELODIES[style][(bar * 4 + beat / 4) % 16];
                if (note)
                    this.voice(at, hz(note), STEP * (style === 2 ? 15 : 6));
            }
            this.step++;
            this.nextTime += STEP;
        }
    }
    envelope(at: number, attack: number, length: number, level: number) {
        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(level, at + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        gain.connect(this.master);
        return gain;
    }
    oscillator(at: number, frequency: number, type: OscillatorType, length: number) {
        const oscillator = this.context.createOscillator();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, at);
        oscillator.start(at);
        oscillator.stop(at + length);
        return oscillator;
    }
    filter(type: BiquadFilterType, frequency: number, q = 1) {
        const filter = this.context.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        filter.Q.value = q;
        return filter;
    }
    note(at: number, frequency: number, type: OscillatorType, length: number, level: number, tone: number) {
        const filter = this.filter("lowpass", tone);
        filter.frequency.setValueAtTime(tone * 1.8, at);
        filter.frequency.exponentialRampToValueAtTime(tone / 3, at + length);
        this.oscillator(at, frequency, type, length).connect(filter).connect(this.envelope(at, 0.005, length, level));
    }
    drum(at: number, from: number, to: number, length: number, level: number) {
        const oscillator = this.oscillator(at, from, "sine", length);
        oscillator.frequency.exponentialRampToValueAtTime(to, at + length * 0.4);
        oscillator.connect(this.envelope(at, 0.003, length, level));
    }
    hit(at: number, tone: number, length: number, level: number) {
        const source = this.context.createBufferSource();
        source.buffer = this.noise;
        source.connect(this.filter("highpass", tone)).connect(this.envelope(at, 0.001, length, level));
        source.start(at);
        source.stop(at + length);
    }
    // An "aah": a buzzy tone through the two resonances of an open mouth, with a little vibrato
    voice(at: number, frequency: number, length: number) {
        const oscillator = this.oscillator(at, frequency, "sawtooth", length);
        const vibrato = this.oscillator(at, 5.2, "sine", length);
        const depth = this.context.createGain();
        depth.gain.value = frequency * 0.008;
        vibrato.connect(depth).connect(oscillator.frequency);
        const output = this.envelope(at, 0.09, length, 0.34);
        for (const [formant, q] of [[800, 6], [1200, 9]])
            oscillator.connect(this.filter("bandpass", formant, q)).connect(output);
    }
}
