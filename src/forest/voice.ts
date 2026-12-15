import processorURL from "./pitch.worklet.ts?worker&url";

export type Frame = { hz: number; time: number };
export type VoiceState =
  | "idle"
  | "starting"
  | "listening"
  | "denied"
  | "unavailable"
  | "interrupted";

export function createVoice(
  getContext: () => AudioContext,
  report: (state: VoiceState) => void,
  frame: (value: Frame) => void,
) {
  let generation = 0;
  let module: Promise<void> | undefined;
  let cleanup: (() => void) | undefined;
  function stop(state: VoiceState = "idle") {
    generation++;
    cleanup?.();
    cleanup = undefined;
    report(state);
  }
  async function start() {
    cleanup?.();
    const ticket = ++generation;
    report("starting");
    const nodes: AudioNode[] = [];
    let stream: MediaStream | undefined;
    let processor: AudioWorkletNode | undefined;
    const interrupted = () => {
      if (ticket === generation) stop("interrupted");
    };
    const release = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());
    cleanup = () => {
      if (processor) {
        processor.port.postMessage("stop");
        processor.port.close();
      }
      for (const node of nodes) node.disconnect();
      if (stream) release(stream);
    };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone unavailable");
      const context = getContext();
      module ??= context.audioWorklet.addModule(processorURL).catch((error) => {
        module = undefined;
        throw error;
      });
      const capture = navigator.mediaDevices
        .getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        })
        .then((s) => {
          if (ticket !== generation) return release(s);
          stream = s;
          const track = s.getAudioTracks()[0];
          track.addEventListener("ended", interrupted, { once: true });
          if (track.readyState === "ended") interrupted();
        });
      await Promise.all([capture, module, context.resume()]);
      if (ticket !== generation || !stream) return;
      context.addEventListener("statechange", checkState);
      function checkState() {
        if (context.state !== "running") interrupted();
      }
      const releaseNodes = cleanup;
      cleanup = () => {
        context.removeEventListener("statechange", checkState);
        releaseNodes();
      };
      if (context.state !== "running") return interrupted();
      const source = context.createMediaStreamSource(stream);
      nodes.push(source);
      const high = context.createBiquadFilter();
      high.type = "highpass";
      high.frequency.value = 55;
      nodes.push(high);
      source.connect(high);
      // Fourth-order Butterworth anti-alias filter before worklet decimation.
      let tail = high;
      for (const q of [0.541196, 1.306563]) {
        const low = context.createBiquadFilter();
        low.type = "lowpass";
        low.frequency.value = 3200;
        low.Q.value = 20 * Math.log10(q);
        nodes.push(low);
        tail.connect(low);
        tail = low;
      }
      processor = new AudioWorkletNode(context, "voice-pitch", {
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: "explicit",
      });
      nodes.push(processor);
      processor.onprocessorerror = interrupted;
      processor.port.onmessage = (event: MessageEvent<Frame>) => {
        if (ticket === generation) frame(event.data);
      };
      tail.connect(processor);
      report("listening");
    } catch (error) {
      if (ticket === generation)
        stop(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "denied"
            : "unavailable",
        );
    }
  }
  return { start, stop };
}
