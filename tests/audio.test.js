import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AudioSystem } from '../src/systems/AudioSystem.js';
import { SOUNDS, SKILL_SOUNDS } from '../src/data/soundData.js';
import { SKILLS } from '../src/data/skillData.js';
import { writeSettings, resetSettingsCache } from '../src/core/Settings.js';

/** AudioContext giả: chỉ đếm số nguồn được bật. */
function fakeContext() {
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0); } });
  const node = () => ({ connect() {}, gain: param(), frequency: param(), start: () => { context.started += 1; }, stop() {} });
  const context = {
    state: 'running', currentTime: 0, sampleRate: 100, started: 0, destination: {},
    createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node, createDynamicsCompressor: node,
    createBuffer: (c, length) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return context;
}

function setup(volume = 0.6) {
  resetSettingsCache();
  writeSettings({ volume });
  const context = fakeContext();
  const audio = new AudioSystem({ createContext: () => context });
  audio.unlock();
  return { audio, context };
}

test('mọi tiếng trong bảng phát được, mọi lớp đều được bật', () => {
  const { audio, context } = setup();
  for (const [id, sound] of Object.entries(SOUNDS)) {
    const before = context.started;
    assert.equal(audio.play(id), true, id);
    assert.equal(context.started - before, sound.layers.length, id);
  }
});

test('kỹ năng tham chiếu đúng tiếng đã khai báo', () => {
  for (const [skill, sound] of Object.entries(SKILL_SOUNDS)) assert.ok(SKILLS[skill] && SOUNDS[sound], skill);
});

test('âm lượng 0, tiếng lạ, chưa mở khóa thì không phát', () => {
  assert.equal(setup(0).audio.play('hit'), false);
  assert.equal(setup().audio.play('khong_co'), false);
  assert.equal(new AudioSystem({ createContext: () => fakeContext() }).play('hit'), false);
});

test('cùng một tiếng không phát dồn trong khoảng `gap`', () => {
  const { audio, context } = setup();
  assert.equal(audio.play('hit'), true);
  assert.equal(audio.play('hit'), false);
  context.currentTime = 1;
  assert.equal(audio.play('hit'), true);
});

test('không có Web Audio thì bỏ qua, không ném lỗi', () => {
  const audio = new AudioSystem({ createContext: () => { throw new Error('no audio'); } });
  audio.unlock();
  assert.equal(audio.play('hit'), false);
  resetSettingsCache();
});
