// A short, dry hard-tile impact with a quieter rebound.
let context: AudioContext | undefined;
let impact: AudioBuffer | undefined;

export function unlockDominoAudio() {
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (!impact) {
      const rate = context.sampleRate;
      impact = context.createBuffer(1, Math.ceil(rate * 0.095), rate);
      const samples = impact.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        const rebound = Math.max(0, t - 0.022);
        const decay = Math.exp(-t * 130);
        samples[i] =
          (Math.random() * 2 - 1) * decay * 0.26 +
          Math.sin(2 * Math.PI * 1430 * t) * decay * 0.45 +
          Math.sin(2 * Math.PI * 2430 * t) * Math.exp(-t * 210) * 0.22 +
          (t >= 0.022
            ? Math.sin(2 * Math.PI * 2010 * rebound) *
              Math.exp(-rebound * 230) *
              0.12
            : 0);
      }
    }
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {}
}

export function dominoImpact(volume: number) {
  if (!volume || !impact || context?.state !== "running") return;
  const source = context.createBufferSource(),
    gain = context.createGain();
  source.buffer = impact;
  gain.gain.value = volume;
  source.connect(gain).connect(context.destination);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start();
}
