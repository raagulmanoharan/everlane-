// Continuous recorded texture, not a repeating recording. Two overlapping read
// heads per RPM layer run on the audio thread; no per-grain main-thread timers.
export const ENGINE_RPMS = [750, 3360, 4099, 4954, 5775];
const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
export function engineBlend(rpm, out = new Float32Array(5)) {
  const revs = clamp(rpm, 500, 6500);
  let high = ENGINE_RPMS.findIndex(r => r >= revs);
  if (high < 0) high = ENGINE_RPMS.length - 1;
  const low = Math.max(0, high - 1);
  const t = high === low ? 1 : clamp((revs - ENGINE_RPMS[low]) / (ENGINE_RPMS[high] - ENGINE_RPMS[low]), 0, 1);
  out.fill(0);
  out[high] = Math.sin(t * Math.PI / 2);
  if (low !== high) out[low] = Math.cos(t * Math.PI / 2);
  return out;
}
const window = Float32Array.from({length: 2049}, (_, i) => .5 - .5 * Math.cos(i / 2048 * Math.PI * 2));
export class RecordedEngineSynth {
  constructor(samples, rate = 48000, seed = 1963) {
    this.rate = rate; this.seed = seed; this.rpm = 850; this.level = 0;
    this.weights = new Float32Array(5); this.grains = 0;
    this.smooth = 1 - Math.exp(-1 / (rate * .06));
    this.layers = samples.map((data, i) => {
      const period = rate * 30 / ENGINE_RPMS[i];
      const hop = Math.round(rate * (.17 + i * .013) / period) * period;
      const layer = {data, period, hop, gain: 0, heads: [{pos: 0, age: 0}, {pos: 0, age: hop}]};
      for (const head of layer.heads) head.pos = this.position(layer, 0);
      return layer;
    });
  }
  random() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return this.seed / 4294967296; }
  position(layer, reference) {
    // Preserve approximate combustion phase while choosing a different section
    // of the source. Exclude clip edges and never wrap through their seam.
    const margin = layer.period * 2, end = layer.data.length - layer.hop * 2 - margin;
    const wanted = margin + this.random() * Math.max(1, end - margin);
    return clamp(reference + Math.round((wanted - reference) / layer.period) * layer.period, margin, end);
  }
  process(out, targetRpm = 850, targetLevel = .1) {
    targetRpm = clamp(targetRpm, 500, 6500); targetLevel = clamp(targetLevel, 0, .25);
    engineBlend(this.rpm, this.weights);
    for (let n = 0; n < out.length; n++) {
      this.rpm += (targetRpm - this.rpm) * this.smooth;
      this.level += (targetLevel - this.level) * this.smooth;
      let sum = 0;
      for (let i = 0; i < this.layers.length; i++) {
        const layer = this.layers[i];
        layer.gain += (this.weights[i] - layer.gain) * this.smooth;
        if (layer.gain < .00001 && this.weights[i] === 0) continue;
        const step = clamp(this.rpm / ENGINE_RPMS[i], .4, 2.4);
        let sample = 0;
        for (let h = 0; h < 2; h++) {
          const head = layer.heads[h];
          if (head.age >= layer.hop * 2) {
            head.age -= layer.hop * 2;
            head.pos = this.position(layer, layer.heads[1 - h].pos) + head.age;
            this.grains++;
          }
          const index = Math.floor(head.pos), t = head.pos - index;
          const value = layer.data[index] * (1 - t) + layer.data[index + 1] * t;
          sample += value * window[Math.min(2048, Math.floor(head.age / (layer.hop * 2) * 2048))];
          head.age += step; head.pos += step;
        }
        sum += sample * layer.gain * (i === 0 ? .7 : 1);
      }
      out[n] = sum * this.level;
    }
  }
}
if (typeof AudioWorkletProcessor !== 'undefined') {
  class RecordedEngineProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [
      {name: 'rpm', defaultValue: 850, minValue: 500, maxValue: 6500, automationRate: 'k-rate'},
      {name: 'level', defaultValue: 0, minValue: 0, maxValue: .25, automationRate: 'k-rate'},
    ]; }
    constructor() {
      super(); this.active = true; this.synth = null;
      this.port.onmessage = ({data}) => {
        if (data.type === 'samples') { this.synth = new RecordedEngineSynth(data.samples, sampleRate); this.port.postMessage({type: 'ready'}); }
        else if (data.type === 'dispose') { this.active = false; this.synth = null; }
      };
    }
    process(inputs, outputs, parameters) {
      if (!this.active) return false;
      const out = outputs[0][0];
      if (this.synth) this.synth.process(out, parameters.rpm[0], parameters.level[0]);
      else out.fill(0);
      return true;
    }
  }
  registerProcessor('everwild-recorded-engine', RecordedEngineProcessor);
}
