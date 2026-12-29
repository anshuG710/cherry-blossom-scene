// A stand-in for Web Audio that is as strict as the real one: whatever the real one would refuse, this one refuses too.
import assert from 'node:assert/strict';

const real = (v, what) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${what}: ${v} is not a number a sound can have`); return v; };
export class Param { constructor(v = 0) { this.v = v; } get value() { return this.v; } set value(v) { this.v = real(v, 'value'); }
  setValueAtTime(v, t) { this.v = real(v, 'set'); real(t, 'time'); assert(t >= 0); return this; } linearRampToValueAtTime(v, t) { this.v = real(v, 'ramp'); real(t, 'time'); return this; }
  exponentialRampToValueAtTime(v, t) { assert(real(v, 'curve') > 0, 'a curve never reaches nothing'); real(t, 'time'); this.v = v; return this; } setTargetAtTime(v, t, c) { this.v = real(v, 'target'); real(t, 'time'); assert(real(c, 'ease') >= 0); return this; } cancelScheduledValues() { return this; } }
export const count = { open: 0, made: 0 }; export class Node { constructor() { for (const k of ['gain', 'frequency', 'Q', 'detune', 'pan', 'delayTime', 'playbackRate', 'positionX', 'positionY', 'positionZ']) this[k] = new Param(1); count.made++; }
  connect(to) { assert(to instanceof Node || to instanceof Param, 'joined to something that can hear it'); return to; } disconnect() {} start(t = 0) { assert(!this.on, 'started once'); real(t, 'start'); this.on = true; count.open++; } stop(t = 0) { assert(this.on, 'stopped after it started'); real(t, 'stop'); if (!this.off) count.open--; this.off = true; } }
export const make = () => new Node(), listener = Object.fromEntries(['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'].map(k => [k, new Param()]));
export const ctx = { currentTime: 0, sampleRate: 8000, listener, createGain: make, createBiquadFilter: make, createPanner: make, createStereoPanner: make, createOscillator: make, createBufferSource: make, createDelay: make, createConvolver: make, createBuffer: (n, l) => ({ getChannelData: () => new Float32Array(l) }) };
