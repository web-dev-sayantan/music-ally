import { createAmbient, type Mode } from "./ambient";

export type Sound = "ambient" | "tanpura";
export const notes = ["F", "F♯", "G", "G♯", "A", "A♯", "B", "C", "C♯", "D", "D♯", "E"];
// Match the audition level of the synthesized pad and the recorded Tanpura mix.
const fullLevel = { ambient: 0.45, tanpura: 0.84 };
const recordedSa = 235.6; // Measured in Acoustic Tanpura 10. See /tanpura-credits.txt.
export const tonicHz = (note: string) =>
  220 * 2 ** ((notes.indexOf(note) - notes.indexOf("A")) / 12);
const rateFor = (note: string) => tonicHz(note) / recordedSa;

export type DroneState = "idle" | "starting" | "playing" | "paused" | "error";

async function loadLoop(context: AudioContext) {
  const response = await fetch("/tanpura.mp3");
  if (!response.ok) throw new Error("Could not load tanpura");
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  // Four complete cycles in Acoustic Tanpura 10. Lower Pa attacks near
  // 2.1, 5.2, 8.2 and 11.3 s, followed by middle Sa, middle Sa, lower Sa.
  // Blend only the ringing tails before Pa so no attacks overlap at the seam.
  const start = Math.round(buffer.sampleRate * 1.9);
  const fade = Math.round(buffer.sampleRate * 0.16);
  const end = Math.round(buffer.sampleRate * 13.95);
  if (buffer.length < end) throw new Error("Incomplete tanpura recording");
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i++) {
      const angle = ((i / fade) * Math.PI) / 2;
      const tail = end - fade + i;
      samples[tail] = samples[tail] * Math.cos(angle) + samples[start - fade + i] * Math.sin(angle);
    }
  }

  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i).slice(start, end),
  );
  const source = new AudioWorkletNode(context, "tanpura", {
    numberOfInputs: 0,
    outputChannelCount: [channels.length],
    processorOptions: { channels, recordedSa },
  });
  const gain = context.createGain();
  gain.gain.value = 0;
  // Low Sa is about 24 dB below Sa in this recording. Reinforce the
  // recorded string so its attack and decay still follow the player.
  const resonance = context.createBiquadFilter();
  resonance.type = "peaking";
  resonance.Q.value = 9;
  resonance.gain.value = 18;
  const body = context.createBiquadFilter();
  body.type = "lowshelf";
  body.gain.value = 4;
  const brightness = context.createBiquadFilter();
  brightness.type = "highshelf";
  brightness.frequency.value = 1800;
  brightness.gain.value = -4;

  source.connect(resonance);
  resonance.connect(body);
  body.connect(brightness);
  brightness.connect(gain);

  // A quiet, damped early reflection adds space without a long reverb tail.
  const reflection = context.createDelay(0.1);
  reflection.delayTime.value = 0.031;
  const damping = context.createBiquadFilter();
  damping.type = "lowpass";
  damping.frequency.value = 1400;
  const wet = context.createGain();
  wet.gain.value = 0.08;
  brightness.connect(reflection);
  reflection.connect(damping);
  damping.connect(wet);
  wet.connect(gain);
  gain.connect(context.destination);
  function retune(sa: number, start: boolean) {
    const now = context.currentTime;
    for (const [param, hz] of [
      [resonance.frequency, sa / 2],
      [body.frequency, sa * 1.3],
    ] as const) {
      if (start) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(hz, now);
      } else {
        param.setTargetAtTime(hz, now, 0.022);
      }
    }
  }
  return { source, gain, retune };
}

export function createDrone(onState: (state: DroneState) => void) {
  let audio: AudioContext | undefined;
  const getContext = () => (audio ??= new AudioContext());
  let loop: ReturnType<typeof loadLoop> | undefined;
  let active: Awaited<ReturnType<typeof loadLoop>> | undefined;
  let pad: ReturnType<typeof createAmbient> | undefined;
  let sound: Sound = "ambient";
  let mode: Mode = "major";
  let note = "C";
  let rate = rateFor(note);
  let tempo = 1;
  let volume = 1;
  let playing = false;
  let pending = false;
  let generation = 0;
  let release: ReturnType<typeof setTimeout> | undefined;

  function update(start = false) {
    active?.source.port.postMessage({ rate, tempo, start });
  }
  function setMode(next: Mode) {
    if (mode === next) return;
    mode = next;
    if (playing && sound === "ambient") pad?.play(tonicHz(note), mode);
  }
  function tune(next: string) {
    if (!notes.includes(next) || next === note) return;
    note = next;
    if (playing && sound === "ambient") pad?.play(tonicHz(note), mode);
    rate = rateFor(note);
    active?.retune(rate * recordedSa, false);
    update();
  }
  function setTempo(percent: number) {
    tempo = Math.min(135, Math.max(65, percent)) / 100;
    update();
  }
  function setVolume(percent: number) {
    // Keep full volume at the original mix level, with finer control near silence.
    volume = (Math.min(100, Math.max(0, percent)) / 100) ** 2;
    if (playing && sound === "ambient") pad?.setVolume(volume * fullLevel.ambient);
    if (active && audio)
      active.gain.gain.setTargetAtTime(volume * fullLevel.tanpura, audio.currentTime, 0.015);
  }
  function syncState() {
    if (playing) onState(audio?.state === "running" ? "playing" : "paused");
  }

  function stop() {
    generation++;
    pending = false;
    if (playing && sound === "ambient") pad?.stop();
    playing = false;
    if (active && audio) {
      const { gain, source } = active;
      gain.gain.setTargetAtTime(0, audio.currentTime, 0.035);
      release = setTimeout(() => source.port.postMessage({ stop: true }), 300);
      active = undefined;
    }
  }
  async function setSound(next: Sound) {
    if (next === sound) return;
    const restart = pending || playing;
    stop();
    sound = next;
    if (restart) await toggle();
  }
  async function toggle() {
    if (pending || playing) {
      stop();
      onState("idle");
      return;
    }
    const request = ++generation;
    pending = true;
    onState("starting");
    try {
      const context = getContext();
      context.onstatechange = syncState;
      if (sound === "ambient") {
        await context.resume();
        if (request !== generation) return;
        pad ??= createAmbient(context);
        pad.setVolume(volume * fullLevel.ambient);
        pad.play(tonicHz(note), mode);
      } else {
        loop ??= context.audioWorklet
          .addModule("/tanpura-processor.js")
          .then(() => loadLoop(context))
          .catch((error) => {
            loop = undefined;
            throw error;
          });
        const [player] = await Promise.all([loop, context.resume()]);
        if (request !== generation) return;
        clearTimeout(release);
        active = player;
        player.retune(rate * recordedSa, true);
        update(true);
        player.gain.gain.setTargetAtTime(volume * fullLevel.tanpura, context.currentTime, 0.09);
      }
      pending = false;
      playing = true;
      syncState();
    } catch {
      if (request !== generation) return;
      pending = false;
      onState("error");
    }
  }
  function dispose() {
    stop();
    pad = undefined;
    clearTimeout(release);
    loop = undefined;
    if (!audio) return;
    audio.onstatechange = null;
    void audio.close();
    audio = undefined;
  }
  return { getContext, toggle, setSound, setMode, tune, setTempo, setVolume, dispose };
}
