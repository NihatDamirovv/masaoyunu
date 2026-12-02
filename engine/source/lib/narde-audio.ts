// Isolated effects extracted from the user-supplied reference video.
let context: AudioContext | undefined;
const buffers: Partial<Record<"dice" | "stone", Promise<AudioBuffer | null>>> =
  {};
const decoded: Partial<Record<"dice" | "stone", AudioBuffer>> = {};
function load(kind: "dice" | "stone") {
  if (!context) return Promise.resolve(null);
  const audio = context;
  return (buffers[kind] ??= fetch(`/audio/narde-${kind}.wav`)
    .then((r) => {
      if (!r.ok) throw Error("Audio unavailable");
      return r.arrayBuffer();
    })
    .then((bytes) => audio.decodeAudioData(bytes))
    .then((buffer) => {
      decoded[kind] = buffer;
      return buffer;
    })
    .catch(() => null));
}
export function unlockNardeAudio() {
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    void context.resume().catch(() => {});
    void load("dice");
    void load("stone");
  } catch {}
}
export function nardeSound(kind: "dice" | "stone", volume: number) {
  if (!volume || !context || context.state !== "running") return;
  const audio = context,
    buffer = decoded[kind];
  // An unavailable effect stays silent rather than sounding late on the next move.
  if (!buffer) return;
  const source = audio.createBufferSource(),
    gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = Math.max(0, Math.min(1, volume));
  source.connect(gain);
  gain.connect(audio.destination);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start();
}
