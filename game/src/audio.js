// Hammer & House — procedural audio (music-free SFX, all WebAudio synthesis).
//
// No audio assets and no network access: every sound below is built from
// oscillators, filtered white-noise buffers and gain envelopes.
//
//   throwStone  soft low thump + short filtered-noise whoosh
//   setSlide    looping filtered noise; gain / filter cutoff follow speed,
//               with a brighter band-passed noise layer added while sweeping
//   clack       granite knock: very short noise burst + decaying sine "ping"
//               partials (fundamental + inharmonic overtone)
//   sweepSwish  one brush stroke: band-passed noise with a swept centre
//   scoreChime  pentatonic sine/triangle arpeggio, one note per point
//   crowdCheer  band-passed noise swell with slow amplitude/filter wobble
//   uiClick     short high sine blip
//   turnTick    tiny square-wave tick for the power meter
//
// The AudioContext is created lazily inside resume() (call it from a user
// gesture). Every other method is a safe no-op until the context exists and
// is running, so game code never has to guard its audio calls.

const MASTER_VOLUME = 0.5;

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function createAudio() {
  let ctx = null; // AudioContext, created lazily by resume()
  let master = null; // master gain (MASTER_VOLUME, or 0 while muted)
  let noiseBuffer = null; // shared 2 s white-noise buffer, built once
  let muted = false;

  // Persistent slide graph (built on first setSlide, then only its
  // parameters are adjusted — safe to call setSlide every frame).
  let slide = null; // { gain, filter, sweepGain, sweepFilter }

  function ready() {
    return ctx !== null && ctx.state === 'running';
  }

  // Build the shared white-noise buffer used by every noise-based sound.
  function buildNoiseBuffer() {
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // One-shot noise source starting at `when`, optionally looping.
  function noiseSource(when, { loop = false, rate = 1 } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = loop;
    src.playbackRate.value = rate;
    // Start at a random offset so repeated bursts don't sound identical.
    src.start(when, Math.random() * 1.5);
    return src;
  }

  // Apply a simple attack/decay envelope to a gain node.
  function envelope(gainNode, when, peak, attack, decay) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, when);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), when + attack);
    g.exponentialRampToValueAtTime(0.0001, when + attack + decay);
  }

  // Create (once) and/or resume the AudioContext. Call from a user gesture.
  function resume() {
    try {
      if (!ctx) {
        const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Ctor) return Promise.resolve(false);
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER_VOLUME;
        // A gentle compressor keeps overlapping clacks/cheers from clipping.
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.ratio.value = 6;
        master.connect(compressor);
        compressor.connect(ctx.destination);
        noiseBuffer = buildNoiseBuffer();
      }
      if (ctx.state === 'suspended') {
        return ctx.resume().then(() => true, () => false);
      }
      return Promise.resolve(ctx.state === 'running');
    } catch {
      return Promise.resolve(false);
    }
  }

  // Stone release: a soft low thump under a brief whoosh of ice noise.
  function throwStone() {
    if (!ready()) return;
    const t = ctx.currentTime;

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(95, t);
    thump.frequency.exponentialRampToValueAtTime(52, t + 0.18);
    const thumpGain = ctx.createGain();
    envelope(thumpGain, t, 0.35, 0.008, 0.2);
    thump.connect(thumpGain).connect(master);
    thump.start(t);
    thump.stop(t + 0.25);

    const whoosh = noiseSource(t);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(350, t + 0.3);
    const whooshGain = ctx.createGain();
    envelope(whooshGain, t, 0.12, 0.02, 0.3);
    whoosh.connect(filter).connect(whooshGain).connect(master);
    whoosh.stop(t + 0.4);
  }

  // Build the persistent slide graph once: a looping noise source through a
  // low-pass filter (the stone on ice) plus a second looping source through
  // a bright band-pass (the broom), each with its own gain.
  function buildSlide() {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    noiseSource(ctx.currentTime, { loop: true }).connect(filter);
    filter.connect(gain).connect(master);

    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.value = 2400;
    sweepFilter.Q.value = 0.8;
    const sweepGain = ctx.createGain();
    sweepGain.gain.value = 0;
    noiseSource(ctx.currentTime, { loop: true, rate: 1.31 }).connect(sweepFilter);
    sweepFilter.connect(sweepGain).connect(master);

    slide = { gain, filter, sweepGain, sweepFilter };
  }

  // Continuous sliding sound. Call every frame while a stone moves: this
  // only retargets gain/filter parameters with short smoothing ramps, it
  // never rebuilds nodes. speed01 is 0..1 (0 = stopped, 1 = full speed);
  // while sweeping, the broom layer fades in and its centre frequency and
  // level wobble at brush-stroke rate (~3 Hz).
  function setSlide(speed01, sweeping) {
    if (!ready()) return;
    if (!slide) buildSlide();
    const speed = clamp01(speed01);
    const t = ctx.currentTime;
    const tau = 0.06; // smoothing time constant, avoids zipper noise

    // Ice rumble: quiet and dark when slow, louder and brighter when fast.
    slide.gain.gain.setTargetAtTime(0.22 * Math.pow(speed, 0.7), t, tau);
    slide.filter.frequency.setTargetAtTime(280 + 1500 * speed, t, tau);

    if (sweeping) {
      const stroke = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 3);
      slide.sweepGain.gain.setTargetAtTime(0.05 + 0.09 * stroke, t, 0.03);
      slide.sweepFilter.frequency.setTargetAtTime(1900 + 1100 * stroke, t, 0.03);
    } else {
      slide.sweepGain.gain.setTargetAtTime(0, t, tau);
    }
  }

  // Fade the slide (and broom) layers out; the graph stays alive for reuse.
  function stopSlide() {
    if (!ready() || !slide) return;
    const t = ctx.currentTime;
    slide.gain.gain.setTargetAtTime(0, t, 0.12);
    slide.sweepGain.gain.setTargetAtTime(0, t, 0.08);
  }

  // Granite-on-granite clack: a millisecond noise burst for the impact
  // transient plus two decaying sine partials for the stone's ring.
  // strength01 (0..1) drives both loudness and pitch — harder hits ring
  // brighter and longer.
  function clack(strength01) {
    if (!ready()) return;
    const s = clamp01(strength01);
    const t = ctx.currentTime;
    const volume = 0.08 + 0.55 * s;

    const burst = noiseSource(t);
    const burstFilter = ctx.createBiquadFilter();
    burstFilter.type = 'bandpass';
    burstFilter.frequency.value = 2600 + 2400 * s;
    burstFilter.Q.value = 1.1;
    const burstGain = ctx.createGain();
    envelope(burstGain, t, volume, 0.002, 0.045 + 0.04 * s);
    burst.connect(burstFilter).connect(burstGain).connect(master);
    burst.stop(t + 0.15);

    const fundamental = 1500 + 1300 * s;
    const partials = [
      { ratio: 1, level: 0.5, decay: 0.1 + 0.16 * s },
      { ratio: 2.76, level: 0.22, decay: 0.05 + 0.07 * s }, // inharmonic overtone
      { ratio: 5.4, level: 0.08, decay: 0.03 + 0.03 * s },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = fundamental * p.ratio;
      const g = ctx.createGain();
      envelope(g, t, volume * p.level, 0.002, p.decay);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + p.decay + 0.05);
    }
  }

  // A single broom stroke: band-passed noise whose centre sweeps up and
  // back down under a soft swell envelope.
  function sweepSwish() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const src = noiseSource(t, { rate: 1.2 });
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(1300, t);
    filter.frequency.exponentialRampToValueAtTime(2800, t + 0.12);
    filter.frequency.exponentialRampToValueAtTime(1500, t + 0.28);
    const g = ctx.createGain();
    envelope(g, t, 0.16, 0.07, 0.22);
    src.connect(filter).connect(g).connect(master);
    src.stop(t + 0.4);
  }

  // Score arpeggio: one pentatonic note per point (clamped to 1..8 notes),
  // each a triangle tone with a quiet octave sine shimmer on top.
  function scoreChime(points) {
    if (!ready()) return;
    const count = Math.min(8, Math.max(1, Math.round(Number(points)) || 1));
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const t = ctx.currentTime;
    for (let i = 0; i < count; i += 1) {
      const at = t + i * 0.11;
      const freq = scale[i];

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      envelope(g, at, 0.22, 0.01, 0.45);
      osc.connect(g).connect(master);
      osc.start(at);
      osc.stop(at + 0.55);

      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = freq * 2;
      const sg = ctx.createGain();
      envelope(sg, at, 0.05, 0.01, 0.3);
      shimmer.connect(sg).connect(master);
      shimmer.start(at);
      shimmer.stop(at + 0.4);
    }
  }

  // Crowd cheer: two detuned layers of band-passed noise swelling in and
  // out, with a slow LFO wobbling the filter so it feels like many voices.
  // `big` cheers are louder, brighter and last roughly twice as long.
  function crowdCheer(big) {
    if (!ready()) return;
    const t = ctx.currentTime;
    const duration = big ? 3.2 : 1.6;
    const peak = big ? 0.4 : 0.2;

    const layers = [
      { rate: 0.9, centre: 750, level: 1 },
      { rate: 1.17, centre: 1250, level: 0.55 },
    ];
    for (const layer of layers) {
      const src = noiseSource(t, { loop: true, rate: layer.rate });
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = layer.centre;
      filter.Q.value = 0.45;

      // Slow wobble of the band centre, like a crowd surging.
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.7 + Math.random() * 0.5;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = layer.centre * 0.35;
      lfo.connect(lfoDepth).connect(filter.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak * layer.level, t + duration * 0.3);
      g.gain.setValueAtTime(peak * layer.level, t + duration * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      src.connect(filter).connect(g).connect(master);
      src.stop(t + duration + 0.1);
      lfo.start(t);
      lfo.stop(t + duration + 0.1);
    }
  }

  // Interface click: a very short, soft high blip.
  function uiClick() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.05);
    const g = ctx.createGain();
    envelope(g, t, 0.12, 0.004, 0.06);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  // Power-meter tick: a tiny, quiet square blip, distinct from uiClick.
  function turnTick() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 1320;
    const g = ctx.createGain();
    envelope(g, t, 0.035, 0.002, 0.03);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  // Muting just zeroes the master gain (with a short ramp to avoid clicks);
  // it works before resume() too — the flag is applied when the context is
  // eventually created.
  function setMuted(value) {
    muted = Boolean(value);
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, ctx.currentTime, 0.02);
    }
  }

  return {
    resume,
    throwStone,
    setSlide,
    stopSlide,
    clack,
    sweepSwish,
    scoreChime,
    crowdCheer,
    uiClick,
    turnTick,
    setMuted,
    get muted() {
      return muted;
    },
  };
}
