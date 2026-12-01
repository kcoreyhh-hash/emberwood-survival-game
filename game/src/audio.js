// Sound with no files: every effect is a short WebAudio oscillator or filtered
// noise burst, made only after the player has pressed something (browsers block
// audio before a gesture). Silent in screenshot mode, where nothing is pressed.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  function noise(seconds, gainValue, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.25, 900); tone(180, 0.08, 'triangle', 0.12, 90); },
    pickup() { tone(660, 0.09, 'sine', 0.14, 880); },
    craft() { tone(392, 0.12, 'triangle', 0.16); tone(523, 0.16, 'triangle', 0.14); },
    hurt() { tone(160, 0.25, 'sawtooth', 0.2, 70); },
    wolfDown() { tone(220, 0.2, 'square', 0.12, 110); },
    howl() { tone(520, 0.7, 'sine', 0.07, 780); },
    dawn() { tone(523, 0.18, 'sine', 0.12); tone(659, 0.18, 'sine', 0.12); tone(784, 0.3, 'sine', 0.12); },
    dusk() { tone(392, 0.3, 'sine', 0.1, 262); },
  };
}
