// Phát âm thanh tổng hợp theo bảng SOUNDS. Chỉ phát tiếng, không chứa logic game.
// Trình duyệt chỉ cho phát sau thao tác đầu tiên của người chơi nên phải gọi `unlock()` từ sự kiện phím / chuột.
// Không có Web Audio (test Node, trình duyệt cũ) thì mọi lệnh đều bỏ qua, không ném lỗi.

import { SOUNDS } from '../data/soundData.js';
import { readSettings } from '../core/Settings.js';

const SILENCE = 0.0001; // exponentialRamp không nhận 0

export class AudioSystem {
  constructor({ createContext, sounds = SOUNDS } = {}) {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    this.createContext = createContext ?? (Context ? () => new Context() : null);
    this.sounds = sounds;
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
  }

  /** Tạo hoặc đánh thức AudioContext. Gọi nhiều lần cũng được. */
  unlock() {
    if (!this.createContext) return;
    try {
      if (!this.context) {
        this.context = this.createContext();
        // Bộ nén giữ cho nhiều tiếng chồng nhau không vỡ
        const compressor = this.context.createDynamicsCompressor();
        compressor.connect(this.context.destination);
        this.master = this.context.createGain();
        this.master.connect(compressor);
      }
      if (this.context.state === 'suspended') this.context.resume()?.catch?.(() => {});
    } catch {
      this.createContext = null; // Máy không phát được thì thôi
      this.context = null;
    }
  }

  /** @returns {boolean} true nếu tiếng được phát */
  play(id) {
    const sound = this.sounds[id];
    const volume = readSettings().volume;
    if (!sound || !this.context || this.context.state !== 'running' || !(volume > 0)) return false;
    const now = this.context.currentTime;
    if (now - (this.lastPlayed.get(id) ?? -Infinity) < (sound.gap ?? 0.02)) return false;
    this.lastPlayed.set(id, now);
    this.master.gain.value = Math.min(1, volume);
    for (const layer of sound.layers) this.playLayer(layer, now + (layer.delay ?? 0), sound.level);
    return true;
  }

  playLayer(layer, start, level = 1) {
    const { context } = this;
    const end = start + layer.duration;
    const gain = context.createGain();
    gain.gain.setValueAtTime(SILENCE, start);
    gain.gain.exponentialRampToValueAtTime(layer.gain * level, start + (layer.attack ?? 0.008));
    gain.gain.exponentialRampToValueAtTime(SILENCE, end);

    let source;
    if (layer.wave === 'noise') {
      source = context.createBufferSource();
      source.buffer = this.getNoise();
      source.loop = true;
    } else {
      source = context.createOscillator();
      source.type = layer.wave;
      source.frequency.setValueAtTime(layer.freq, start);
      source.frequency.exponentialRampToValueAtTime(layer.to, end);
    }

    let output = source;
    if (layer.filter) {
      const filter = context.createBiquadFilter();
      filter.type = layer.filter.type;
      filter.frequency.setValueAtTime(layer.filter.freq, start);
      filter.frequency.exponentialRampToValueAtTime(layer.filter.to, end);
      output.connect(filter);
      output = filter;
    }
    output.connect(gain);
    gain.connect(this.master);
    source.start(start);
    source.stop(end + 0.02);
  }

  /** Một giây nhiễu trắng, tạo một lần rồi dùng lại. */
  getNoise() {
    if (!this.noiseBuffer) {
      const length = this.context.sampleRate;
      this.noiseBuffer = this.context.createBuffer(1, length, length);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }
}
