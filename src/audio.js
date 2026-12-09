// AAA Hybrid Web Audio Engine: Real Sampled MP3 SFX + DynamicsCompressor + Seamless BGM Loop + Procedural Fallback!

const SAMPLE_FILES = {
  rifle: './assets/audio/rifle.mp3',
  cannon: './assets/audio/cannon.mp3',
  shell_clink: './assets/audio/shell_clink.mp3',
  boost_dash: './assets/audio/boost_dash.mp3',
  saber_slash: './assets/audio/saber_slash.mp3',
  parry_clang: './assets/audio/parry_clang.mp3',
  armor_hit: './assets/audio/armor_hit.mp3',
  shield_break: './assets/audio/shield_break.mp3',
  explosion: './assets/audio/explosion.mp3',
  missile_launch: './assets/audio/missile_launch.mp3',
  warn_beep: './assets/audio/warn_beep.mp3',
  bgm_night: './assets/audio/bgm_night.mp3',
};

export function createAudio() {
  let ctx = null;
  let masterComp = null;
  let masterGain = null;
  let bgmGain = null;
  let bgmSource = null;
  let bgmStarted = false;
  let noiseBuf = null;
  let thrusterGain = null;
  let thrusterFilter = null;
  let muted = false;
  let samplesLoading = false;
  const sampleBufs = {};
  const lastPlayedAt = {};

  function preloadSamples() {
    if (!ctx || samplesLoading) return;
    samplesLoading = true;
    for (const [key, url] of Object.entries(SAMPLE_FILES)) {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && ctx ? ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (!buf) return;
          sampleBufs[key] = buf;
          if (key === 'bgm_night' && !bgmStarted && !muted) startBgm();
        })
        .catch(() => {});
    }
  }

  function startBgm() {
    if (!ctx || !sampleBufs.bgm_night || bgmStarted) return;
    bgmStarted = true;
    const src = ctx.createBufferSource();
    src.buffer = sampleBufs.bgm_night;
    src.loop = true;
    src.connect(bgmGain);
    src.start(0);
    bgmSource = src;
  }

  function playSample(key, { vol = 0.75, rate = 1.0, jitter = 0.05, delay = 0, minGap = 0 } = {}) {
    if (!ensure()) return false;
    const buf = sampleBufs[key];
    if (!buf) return false;
    const now = ctx.currentTime;
    if (minGap > 0 && lastPlayedAt[key] && (now - lastPlayedAt[key]) < minGap) return true;
    lastPlayedAt[key] = now;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const r = rate * (1 + (Math.random() - 0.5) * 2 * jitter);
    src.playbackRate.setValueAtTime(Math.max(0.45, Math.min(2.2, r)), now + delay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now + delay);
    src.connect(g);
    g.connect(masterComp);
    src.start(now + delay);
    return true;
  }

  function ensure() {
    if (muted) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();

      // Studio DynamicsCompressor prevents clipping when cannons, explosions & missiles overlap!
      masterComp = ctx.createDynamicsCompressor();
      masterComp.threshold.value = -14;
      masterComp.knee.value = 18;
      masterComp.ratio.value = 4.5;
      masterComp.attack.value = 0.003;
      masterComp.release.value = 0.14;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.92;
      masterComp.connect(masterGain);
      masterGain.connect(ctx.destination);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.24;
      bgmGain.connect(masterGain);

      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      thrusterFilter = ctx.createBiquadFilter();
      thrusterFilter.type = 'bandpass';
      thrusterFilter.frequency.value = 240;
      thrusterFilter.Q.value = 1.5;
      thrusterGain = ctx.createGain();
      thrusterGain.gain.value = 0.0001;
      src.connect(thrusterFilter);
      thrusterFilter.connect(thrusterGain);
      thrusterGain.connect(masterComp);
      src.start();

      preloadSamples();
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (sampleBufs.bgm_night && !bgmStarted && !muted) startBgm();
    return true;
  }

  function shellClink(pitchMul = 1.0, delay = 0.26) {
    playSample('shell_clink', { vol: 0.26, rate: pitchMul, jitter: 0.10, delay, minGap: 0.14 });
  }

  function setThruster(level) {
    if (!ctx || !thrusterGain || muted) return;
    const now = ctx.currentTime;
    thrusterGain.gain.setTargetAtTime(0.003 + Math.min(1, level) * 0.05, now, 0.05);
    thrusterFilter.frequency.setTargetAtTime(170 + Math.min(1, level) * 680, now, 0.05);
  }

  function beam(pitchMul = 1.0, vol = 0.12) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(1580 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchMul, now + 0.11);
    osc2.frequency.setValueAtTime(2350 * pitchMul, now);
    osc2.frequency.exponentialRampToValueAtTime(380 * pitchMul, now + 0.09);

    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1650 * pitchMul, now);
    filt.Q.value = 1.3;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(filt); osc2.connect(filt); filt.connect(g); g.connect(ctx.destination);
    osc.start(now); osc2.start(now); osc.stop(now + 0.14); osc2.stop(now + 0.14);
  }

  function megaBeam() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(g); sub.connect(g); g.connect(ctx.destination);
    osc.start(now); sub.start(now); osc.stop(now + 0.45); sub.stop(now + 0.45);
    explosion(false);
  }

  function saberSlash(comboIdx = 0) {
    if (playSample('saber_slash', { vol: 0.68, rate: 0.92 + comboIdx * 0.06, jitter: 0.04 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const base = 360 + comboIdx * 105;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 1.7, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.18);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(2100 + comboIdx * 450, now);
    nf.frequency.exponentialRampToValueAtTime(420, now + 0.17);
    nf.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g); src.connect(nf); nf.connect(g); g.connect(ctx.destination);
    osc.start(now); src.start(now); osc.stop(now + 0.2); src.stop(now + 0.2);
  }

  function hitImpact(heavy = false) {
    if (playSample('armor_hit', { vol: heavy ? 0.72 : 0.45, rate: heavy ? 0.88 : 1.08, jitter: 0.08, minGap: 0.055 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(heavy ? 185 : 290, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.17 : 0.08));

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(heavy ? 2600 : 1400, now);
    f.frequency.exponentialRampToValueAtTime(200, now + (heavy ? 0.18 : 0.09));

    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.28 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.19 : 0.1));
    osc.connect(g); src.connect(f); f.connect(g); g.connect(ctx.destination);
    osc.start(now); src.start(now); osc.stop(now + 0.2); src.stop(now + 0.2);
  }

  function boostDash() {
    if (playSample('boost_dash', { vol: 0.62, rate: 1.0, jitter: 0.05, minGap: 0.12 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1150, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.20);
    f.Q.value = 1.6;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(f); f.connect(g); osc.connect(g); g.connect(ctx.destination);
    src.start(now); osc.start(now); src.stop(now + 0.23); osc.stop(now + 0.23);
  }

  function newtypeEvade() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    [880, 1318.5, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + i * 0.03 + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.26);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + i * 0.03); osc.stop(now + i * 0.03 + 0.27);
    });
  }

  function funnelDeploy() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620 + i * 190, now + i * 0.035);
      osc.frequency.exponentialRampToValueAtTime(1480 + i * 160, now + i * 0.035 + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.1);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + i * 0.035); osc.stop(now + i * 0.035 + 0.11);
    }
  }

  function missileLaunch() {
    if (playSample('missile_launch', { vol: 0.56, rate: 1.0, jitter: 0.06, minGap: 0.18 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(1200, now);
    f.frequency.exponentialRampToValueAtTime(3400, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.10, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(now); src.stop(now + 0.15);
  }

  function explosion(big = false) {
    if (playSample('explosion', { vol: big ? 0.88 : 0.52, rate: big ? 0.92 : 1.12, jitter: 0.08, minGap: 0.07 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const dur = big ? 0.58 : 0.28;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(big ? 960 : 680, now);
    f.frequency.exponentialRampToValueAtTime(65, now + dur);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(big ? 115 : 92, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(big ? 0.34 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f); f.connect(g); sub.connect(g); g.connect(ctx.destination);
    src.start(now); sub.start(now); src.stop(now + dur + 0.02); sub.stop(now + dur + 0.02);
  }

  function staggerBreak() {
    if (playSample('shield_break', { vol: 0.82, rate: 1.0, jitter: 0.03, minGap: 0.15 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    [523.25, 783.99, 1046.5, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.3);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + idx * 0.04); osc.stop(now + idx * 0.04 + 0.32);
    });
  }

  function spaBurst() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.30);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.4);
    explosion(true);
  }

  function warnBeep() {
    if (playSample('warn_beep', { vol: 0.48, rate: 1.0, jitter: 0.02, minGap: 0.45 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1180, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.08);
  }

  function lockBeep() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1820, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.05);
  }

  function shieldUp() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.11);
  }

  function shieldBlock() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.12);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400, now);
    f.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g); src.connect(f); f.connect(g); g.connect(ctx.destination);
    osc.start(now); src.start(now); osc.stop(now + 0.14); src.stop(now + 0.14);
  }

  function justGuard() {
    if (playSample('parry_clang', { vol: 0.92, rate: 1.0, jitter: 0.04 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    // Crisp resonant metallic parry clang + radiant high harmonic shimmer!
    [987.77, 1479.98, 1975.53, 2959.96].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.018);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + i * 0.018 + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.22 : 0.13, now + i * 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.018 + 0.32);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + i * 0.018); osc.stop(now + i * 0.018 + 0.34);
    });
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(55, now + 0.15);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(sg); sg.connect(ctx.destination);
    sub.start(now); sub.stop(now + 0.17);
  }

  function autocannon(pitchMul = 1.0, vol = 0.085) {
    if (playSample('rifle', { vol: 0.52, rate: pitchMul, jitter: 0.06, minGap: 0.045 })) {
      shellClink(1.05, 0.28);
      return;
    }
    if (!ensure()) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime((1350 + Math.random() * 280) * pitchMul, now);
    f.Q.value = 1.4;
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(195 * pitchMul, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(f); f.connect(g); sub.connect(g); g.connect(ctx.destination);
    src.start(now); sub.start(now); src.stop(now + 0.07); sub.stop(now + 0.07);
  }

  function heavyCannon() {
    if (playSample('cannon', { vol: 0.85, rate: 1.0, jitter: 0.05 })) {
      shellClink(0.76, 0.42);
      return;
    }
    if (!ensure()) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1450, now);
    f.frequency.exponentialRampToValueAtTime(140, now + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(g); src.connect(f); f.connect(g); g.connect(ctx.destination);
    sub.start(now); src.start(now); sub.stop(now + 0.28); src.stop(now + 0.28);
  }

  function empPulse() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.34);
    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2400, now);
    ring.frequency.exponentialRampToValueAtTime(620, now + 0.26);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g); ring.connect(g); g.connect(ctx.destination);
    osc.start(now); ring.start(now); osc.stop(now + 0.38); ring.stop(now + 0.38);
  }

  function metalRicochet() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const base = 2200 + Math.random() * 1100;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.065);
  }

  // Crisp mechanical magnetic-latch holster click + katana unsheathe shimmer on weapon swap!
  function weaponSwap(kind = 'rifle') {
    if (!ensure()) return;
    const now = ctx.currentTime;
    // 1. Magnetic clamp snap click
    const click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(kind === 'cannon' ? 420 : 680, now);
    click.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    click.connect(cg); cg.connect(ctx.destination);
    click.start(now); click.stop(now + 0.055);

    // 2. High-pitched metallic slide / unsheathe ring (extra crisp for Saber!)
    const isBlade = kind === 'saber' || kind === 'halberd';
    const ring = ctx.createOscillator();
    ring.type = isBlade ? 'triangle' : 'sawtooth';
    ring.frequency.setValueAtTime(isBlade ? 1680 : 320, now + 0.04);
    ring.frequency.exponentialRampToValueAtTime(isBlade ? 3400 : 760, now + (isBlade ? 0.20 : 0.12));
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(isBlade ? 0.075 : 0.055, now + 0.04);
    rg.gain.exponentialRampToValueAtTime(0.001, now + (isBlade ? 0.24 : 0.14));
    ring.connect(rg); rg.connect(ctx.destination);
    ring.start(now + 0.04); ring.stop(now + (isBlade ? 0.25 : 0.15));
  }

  function reloadClick(complete = false) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const freqs = complete ? [420, 980] : [520, 260];
    freqs.forEach((f0, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * (complete ? 1.45 : 0.65), t + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.07);
    });
  }

  function armorCrunch(heavy = false) {
    if (playSample('armor_hit', { vol: heavy ? 0.78 : 0.48, rate: heavy ? 0.85 : 1.05, jitter: 0.08, minGap: 0.055 })) return;
    if (!ensure()) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 1850 : 2400, now);
    bp.frequency.exponentialRampToValueAtTime(heavy ? 320 : 580, now + (heavy ? 0.22 : 0.12));
    bp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.26 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.13));
    src.connect(bp); bp.connect(g); g.connect(ctx.destination);
    src.start(now); src.stop(now + (heavy ? 0.25 : 0.14));
  }

  function executionFinish() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    // 1. Seismic sub-bass kinetic impact drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg); sg.connect(ctx.destination);
    sub.start(now); sub.stop(now + 0.60);

    // 2. Twin high-voltage anime blade rend chord
    [1320, 1980, 2640].forEach((fr, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fr, now + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(fr * 0.28, now + 0.36 + i * 0.025);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = fr;
      filt.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.40 + i * 0.025);
      osc.connect(filt); filt.connect(g); g.connect(ctx.destination);
      osc.start(now + i * 0.025); osc.stop(now + 0.42 + i * 0.025);
    });

    // 3. Explosive metallic shear burst
    armorCrunch(true);
    explosion(true);
  }

  function iaidoChargeChime() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    // Razor-sharp katana tsuba-lock metallic ping!
    [1760, 2637, 3520].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.014);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 / (i + 1), now + i * 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28 + i * 0.03);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + i * 0.014); osc.stop(now + 0.32);
    });
  }

  function swordQiWave(isCrescent = false) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const dur = isCrescent ? 0.36 : 0.30;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(isCrescent ? 2400 : 1450, now);
    f.frequency.exponentialRampToValueAtTime(280, now + dur);
    f.Q.value = 3.2;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isCrescent ? 720 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.19, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f); f.connect(g); osc.connect(g); g.connect(ctx.destination);
    src.start(now); osc.start(now); src.stop(now + dur + 0.02); osc.stop(now + dur + 0.02);
  }

  return {
    unlock: ensure,
    setThruster,
    beam,
    autocannon,
    heavyCannon,
    empPulse,
    metalRicochet,
    megaBeam,
    saberSlash,
    hitImpact,
    boostDash,
    newtypeEvade,
    shieldUp,
    shieldBlock,
    justGuard,
    funnelDeploy,
    missileLaunch,
    explosion,
    staggerBreak,
    spaBurst,
    warnBeep,
    lockBeep,
    weaponSwap,
    reloadClick,
    armorCrunch,
    executionFinish,
    iaidoChargeChime,
    swordQiWave,
    shellClink,
    parryClang: justGuard,
    toggleMute() {
      muted = !muted;
      if (ctx && masterGain) masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.92, ctx.currentTime, 0.03);
      if (muted && thrusterGain && ctx) thrusterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
      return muted;
    },
    get muted() { return muted; },
    get loadedCount() { return Object.keys(sampleBufs).length; },
  };
}
