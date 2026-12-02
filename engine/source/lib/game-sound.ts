type Voice = readonly [OscillatorType, number, number, number];
const voices: Record<string, Voice> = {
  "2048": ["sine", 390, 760, 0.1],
  memory: ["triangle", 680, 910, 0.095],
  xo: ["sine", 560, 720, 0.08],
  "connect-4": ["triangle", 290, 120, 0.1],
  quiz: ["sine", 780, 1110, 0.09],
  sudoku: ["sine", 560, 470, 0.065],
  "block-master": ["square", 235, 420, 0.075],
  hangman: ["triangle", 450, 610, 0.06],
  "sliding-puzzle": ["triangle", 290, 180, 0.11],
  naval: ["triangle", 130, 95, 0.085],
  checkers: ["triangle", 240, 100, 0.062],
  chess: ["triangle", 325, 136, 0.075],
  solitaire: ["triangle", 740, 490, 0.075],
  domino: ["triangle", 770, 156, 0.062],
  "who-am-i": ["sine", 430, 720, 0.13],
  mines: ["square", 370, 205, 0.07],
  lights: ["sine", 570, 900, 0.12],
  "code-breaker": ["square", 590, 780, 0.07],
  reversi: ["triangle", 355, 188, 0.075],
  "okey-101": ["triangle", 820, 350, 0.064],
  narde: ["triangle", 290, 100, 0.09],
  ludo: ["triangle", 610, 240, 0.09],
  vampire: ["sine", 230, 126, 0.19],
  reaction: ["triangle", 500, 980, 0.1],
  "ten-seconds": ["sine", 1380, 940, 0.048],
  race: ["triangle", 210, 550, 0.2],
  estate: ["triangle", 490, 215, 0.12],
  "daily-quiz": ["sine", 660, 860, 0.1],
  golf: ["triangle", 310, 180, 0.11],
};
let audio: AudioContext | undefined;
let noise: AudioBuffer | undefined;
let waterNoise: AudioBuffer | undefined;
const cards = new Set(["memory", "solitaire"]);
const pieces = new Set(["chess", "checkers", "xo", "connect-4", "reversi", "okey-101"]);
let friction: AudioBuffer | undefined;

function boardSound(ctx: AudioContext, game: string, pitch: number, volume: number) {
  const card = cards.has(game);
  const duration = card ? 0.105 : 0.043;
  if (!friction) {
    friction = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.12), ctx.sampleRate);
    const data = friction.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const sound = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  const now = ctx.currentTime;
  sound.buffer = friction;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(card ? 3200 : pitch * 5, now);
  filter.frequency.exponentialRampToValueAtTime(card ? 1250 : pitch * 2, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume * (card ? 0.14 : 0.24), now + (card ? 0.016 : 0.003));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  sound.connect(filter).connect(gain).connect(ctx.destination);
  sound.start(now, 0, duration);
  sound.onended = () => { sound.disconnect(); filter.disconnect(); gain.disconnect(); };
  if (!card) note(ctx, now, "sine", pitch, pitch * 0.45, duration, volume * 0.12);
}

export function unlockGameSound() {
  try {
    audio ??= new AudioContext({ latencyHint: "interactive" });
    if (audio.state === "suspended") void audio.resume().catch(() => {});
  } catch {}
}

function note(
  ctx: AudioContext,
  when: number,
  type: OscillatorType,
  start: number,
  end: number,
  duration: number,
  volume: number,
) {
  const oscillator = ctx.createOscillator(),
    gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(start, when);
  oscillator.frequency.exponentialRampToValueAtTime(end, when + duration);
  gain.gain.setValueAtTime(0.001, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(when);
  oscillator.stop(when + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

export function startRaceEngine() {
  if (!audio || audio.state !== "running") return null;
  const ctx = audio;
  const engine = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  engine.type = "sawtooth";
  filter.type = "lowpass";
  gain.gain.value = 0;
  engine.connect(filter).connect(gain).connect(ctx.destination);
  engine.start();
  return {
    update(speed: number, gas: boolean, volume: number) {
      const gear = Math.min(4, Math.floor(speed / 24));
      const rpm = 36 + gear * 3 + (speed - gear * 24) * 1.7;
      engine.frequency.setTargetAtTime(rpm + (gas ? 8 : 0), ctx.currentTime, 0.085);
      filter.frequency.setTargetAtTime(rpm * (gas ? 5.4 : 3), ctx.currentTime, 0.08);
      gain.gain.setTargetAtTime(volume * (gas ? 0.051 : 0.023), ctx.currentTime, 0.04);
    },
    stop() {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
      engine.stop(ctx.currentTime + 0.05);
      engine.onended = () => { engine.disconnect(); filter.disconnect(); gain.disconnect(); };
    }
  };
}

export function dropWaterSound(kind: "stream" | "floor" | "bowl", volume: number) {
  if (!audio || audio.state !== "running" || volume <= 0) return;
  const ctx = audio;
  const now = ctx.currentTime;
  if (!waterNoise) {
    waterNoise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
    const samples = waterNoise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const stream = kind === "stream";
  const bowl = kind === "bowl";
  const duration = stream ? 0.23 : bowl ? 0.18 : 0.11;
  source.buffer = waterNoise;
  filter.type = "bandpass";
  filter.Q.value = bowl ? 2.4 : 0.8;
  filter.frequency.setValueAtTime(stream ? 2450 : bowl ? 1550 : 2100, now);
  filter.frequency.exponentialRampToValueAtTime(stream ? 1800 : bowl ? 580 : 780, now + duration);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume * (stream ? 0.105 : bowl ? 0.24 : 0.16), now + (stream ? 0.035 : 0.008));
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now, Math.random() * (waterNoise.duration - duration), duration);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  if (bowl) note(ctx, now + 0.012, "sine", 470, 265, 0.085, volume * 0.065);
}

export function gameSound(
  game: string,
  effect: "move" | "win" | "launch" | "impact" | "miss" | "flag",
  volume: number,
) {
  if (!audio || audio.state !== "running" || volume <= 0) return;
  const ctx = audio,
    now = ctx.currentTime;
  const [voice, base, end, duration] = voices[game] ?? voices.xo;
  if (effect === "flag") {
    note(ctx, now, "sine", 780, 230, 0.11, volume * 0.13);
    note(ctx, now + 0.13, "triangle", 285, 90, 0.1, volume * 0.22);
    return;
  }
  if (effect === "move") {
    if (cards.has(game) || pieces.has(game)) {
      boardSound(ctx, game, base, volume);
      return;
    }
    note(
      ctx,
      now,
      voice,
      base,
      end,
      duration,
      volume * (voice === "square" ? 0.045 : 0.1),
    );
    return;
  }
  if (effect === "win") {
    const root = base < 345 ? 349 : 440;
    for (const [index, ratio] of [1, 1.25, 1.5, 2].entries()) {
      note(
        ctx,
        now + index * 0.1,
        "triangle",
        root * ratio,
        root * ratio,
        index === 3 ? 0.38 : 0.17,
        volume * 0.13,
      );
      if (index === 3)
        note(
          ctx,
          now + 0.3,
          "sine",
          root * 1.5,
          root * 1.5,
          0.33,
          volume * 0.06,
        );
    }
    return;
  }
  if (effect === "launch") {
    note(ctx, now, "sine", 1300, 260, 0.35, volume * 0.09);
    return;
  }
  const hit = effect === "impact";
  noise ??= ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 0.4),
    ctx.sampleRate,
  );
  const samples = noise.getChannelData(0);
  if (samples[0] === 0)
    for (let i = 0; i < samples.length; i++)
      samples[i] =
        (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.1));
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = noise;
  filter.type = hit ? "lowpass" : "bandpass";
  filter.frequency.setValueAtTime(hit ? 1300 : 1250, now);
  filter.frequency.exponentialRampToValueAtTime(hit ? 90 : 380, now + 0.28);
  gain.gain.setValueAtTime(volume * (hit ? 0.36 : 0.15), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  if (hit) note(ctx, now, "sine", 108, 38, 0.3, volume * 0.18);
}
