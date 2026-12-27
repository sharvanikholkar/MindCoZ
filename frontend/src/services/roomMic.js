import {
  loadRnnoise,
  RnnoiseWorkletNode,
} from "@sapphi-red/web-noise-suppressor";
import moduleUrl from "@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url&no-inline";
import url from "@sapphi-red/web-noise-suppressor/rnnoise.wasm?url";
import simdUrl from "@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url";

const modules = new WeakMap();
async function noiseFilter(context) {
  if (!context.audioWorklet || context.sampleRate !== 48000) return null;
  try {
    if (!modules.has(context))
      modules.set(
        context,
        Promise.all([
          context.audioWorklet.addModule(moduleUrl),
          loadRnnoise({ url, simdUrl }),
        ]),
      );
    const [, binary] = await modules.get(context);
    return new RnnoiseWorkletNode(context, {
      wasmBinary: binary.slice(0),
      maxChannels: 1,
    });
  } catch {
    // Keep the browser's audio processing if an audio worklet is unavailable.
    return null;
  }
}

/** Process a live mono stream locally. No recorder or speaker connection. */
export async function openRoomMic(context, meter) {
  const source = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: { ideal: 1 },
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
    video: false,
  });
  let frame, output, denoise, input;
  function close() {
    cancelAnimationFrame(frame);
    input?.disconnect();
    denoise?.disconnect();
    denoise?.destroy();
    for (const stream of [source, output?.stream])
      stream?.getTracks().forEach((track) => track.stop());
    if (meter.current) meter.current.value = 0;
  }
  try {
    if (context.state !== "running") throw Error("Audio processing is paused");
    denoise = await noiseFilter(context);
    input = context.createMediaStreamSource(source);
    const filter = context.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 85;
    const boost = context.createGain();
    boost.gain.value = denoise ? 1.75 : 1.1;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;
    const analyser = context.createAnalyser();
    output = context.createMediaStreamDestination();
    input.connect(filter);
    if (denoise) filter.connect(denoise);
    (denoise || filter)
      .connect(boost)
      .connect(compressor)
      .connect(analyser)
      .connect(output);
    const samples = new Float32Array(analyser.fftSize);
    function measure() {
      analyser.getFloatTimeDomainData(samples);
      const power = samples.reduce((sum, x) => sum + x * x, 0) / samples.length;
      if (meter.current)
        meter.current.value = Math.max(
          0,
          Math.min(60, 60 + 10 * Math.log10(power + 1e-9)),
        );
      frame = requestAnimationFrame(measure);
    }
    measure();
    return {
      filtered: Boolean(denoise),
      track: output.stream.getAudioTracks()[0],
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
