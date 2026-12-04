/**
 * Ambient sound for the intro, made live with the Web Audio API (no files).
 * Off until the student turns it on: browsers only allow audio after a click.
 *
 *  - a deep drone: two low sines a fifth apart, slowly breathing
 *  - "cosmic wind": soft noise through a slowly moving low-pass filter
 *  - transitions: a filtered noise swell
 *  - particles: rare, quiet high blips
 */

type Engine = { ctx: AudioContext; master: GainNode; stop: () => void; whoosh: () => void };

let engine: Engine | null = null;

function noiseBuffer(ctx: AudioContext, seconds = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    // brown-ish noise: deep and soft
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

export function startSound() {
  if (engine || typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 2.5);

  // Drone
  const drone = ctx.createGain();
  drone.gain.value = 0.18;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 420;
  drone.connect(lp).connect(master);
  const oscs = [55, 82.4, 110.2].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? "triangle" : "sine";
    o.frequency.value = f;
    o.detune.value = (i - 1) * 4;
    const g = ctx.createGain();
    g.gain.value = i === 2 ? 0.25 : 0.6;
    o.connect(g).connect(drone);
    o.start();
    return o;
  });
  // breathing
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.05;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.06;
  lfo.connect(lfoGain).connect(drone.gain);
  lfo.start();

  // Wind
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer(ctx, 4);
  wind.loop = true;
  const wf = ctx.createBiquadFilter();
  wf.type = "lowpass";
  wf.frequency.value = 300;
  wf.Q.value = 3;
  const wg = ctx.createGain();
  wg.gain.value = 0.12;
  wind.connect(wf).connect(wg).connect(master);
  wind.start();
  const wlfo = ctx.createOscillator();
  wlfo.frequency.value = 0.03;
  const wlg = ctx.createGain();
  wlg.gain.value = 180;
  wlfo.connect(wlg).connect(wf.frequency);
  wlfo.start();

  // Rare particle blips
  const blip = () => {
    if (!engine) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 1400 + Math.random() * 1600;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.012, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    o.connect(g).connect(master);
    o.start();
    o.stop(ctx.currentTime + 1);
  };
  const blips = window.setInterval(blip, 2600);

  const whoosh = () => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, 2);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(180, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + 1.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
    s.connect(f).connect(g).connect(master);
    s.start();
    s.stop(ctx.currentTime + 1.7);
  };

  const stop = () => {
    window.clearInterval(blips);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    window.setTimeout(() => {
      [...oscs, lfo, wlfo].forEach((o) => o.stop());
      wind.stop();
      void ctx.close();
    }, 700);
  };
  engine = { ctx, master, stop, whoosh };
}

export function stopSound() {
  engine?.stop();
  engine = null;
}

/** A transition swell, if sound is on. */
export function whoosh() {
  engine?.whoosh();
}
