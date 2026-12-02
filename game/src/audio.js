export function createAudio() {
  let context = null, master = null, engineGain = null, engineOsc = null, lastSkid = 0;
  let rainGain = null, musicTimer = null, musicStep = 0, muted = false, initialized = false;
  const scale = [0, 3, 7, 10, 12, 10, 7, 5, 3, 0, -2, 3, 7, 10, 5, 2];
  function init() {
    if (initialized) return context;
    initialized = true;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain(); master.gain.value = muted ? 0 : 0.48; master.connect(context.destination);
      engineGain = context.createGain(); engineGain.gain.value = 0.0001; engineGain.connect(master);
      engineOsc = context.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 50; engineOsc.connect(engineGain); engineOsc.start();
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650;
      const rain = context.createBufferSource();
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * 0.18;
      rain.buffer = buffer; rain.loop = true;
      rainGain = context.createGain(); rainGain.gain.value = 0.08;
      rain.connect(filter); filter.connect(rainGain); rainGain.connect(master); rain.start();
      startMusic();
      return context;
    } catch { context = null; return null; }
  }
  function startMusic() {
    if (!context || musicTimer) return;
    const tick = () => {
      if (!context || context.state !== 'running' || muted) return;
      try {
        const note = scale[musicStep % scale.length];
        const octave = musicStep % 8 === 4 ? 2 : 1;
        const frequency = 110 * Math.pow(2, (note + (octave-1)*12) / 12);
        const oscillator = context.createOscillator(), envelope = context.createGain();
        oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
        const now = context.currentTime;
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.exponentialRampToValueAtTime(0.035, now+0.025);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now+0.48);
        oscillator.connect(envelope); envelope.connect(master); oscillator.start(now); oscillator.stop(now+0.5);
        musicStep++;
      } catch {}
    };
    musicTimer = window.setInterval(tick, 390);
  }
  function chime(frequency = 660, duration = 0.18, wave = 'sine') {
    try {
      const ctx = init(); if (!ctx || ctx.state !== 'running' || muted) return;
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      oscillator.type = wave; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime+0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+duration);
      oscillator.connect(gain); gain.connect(master); oscillator.start(); oscillator.stop(ctx.currentTime+duration+0.02);
    } catch {}
  }
  return {
    init,
    resume() { try { const ctx = init(); if (ctx?.state === 'suspended') ctx.resume().catch(()=>{}); } catch {} },
    update(car, wet = false) {
      try {
        if (!context || !engineOsc) return;
        const time = context.currentTime;
        engineOsc.frequency.setTargetAtTime(43 + car.speed*2.45 + (car.boost ? 20 : 0), time, 0.08);
        engineGain.gain.setTargetAtTime(muted ? 0.0001 : 0.025 + car.speed*0.0014, time, 0.12);
        rainGain.gain.setTargetAtTime(muted ? 0.0001 : wet ? 0.12 : 0.075, time, 0.3);
      } catch {}
    },
    countdown(number) { chime(number === 0 ? 880 : 440, 0.22, 'sine'); },
    boost() { chime(780, 0.24, 'triangle'); },
    splash() { chime(220, 0.1, 'sine'); },
    skid(amount = 0.5) {
      try {
        const ctx = context;
        if (!ctx || ctx.state !== 'running' || muted || amount < 0.25 || ctx.currentTime-lastSkid < 0.16) return;
        lastSkid=ctx.currentTime;
        const oscillator=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
        oscillator.type='sawtooth';oscillator.frequency.value=920+Math.min(500,amount*420);
        filter.type='lowpass';filter.frequency.value=1850;gain.gain.setValueAtTime(0.0001,ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(Math.min(.045,.018+amount*.02),ctx.currentTime+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.14);
        oscillator.connect(filter);filter.connect(gain);gain.connect(master);oscillator.start();oscillator.stop(ctx.currentTime+.16);
      } catch {}
    },
    toggleMute() {
      muted = !muted;
      try { if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.48, context.currentTime, 0.04); } catch {}
      return muted;
    },
    get muted() { return muted; },
  };
}
