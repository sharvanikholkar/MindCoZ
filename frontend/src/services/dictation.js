import { openRoomMic } from "./roomMic";
import { recognizeWords } from "./voiceNames";
const errors = {
  "not-allowed":
    "Microphone blocked. Allow microphone access in site settings and Windows privacy settings, then try again.",
  "service-not-allowed":
    "Speech recognition is disabled by your browser. Check browser permissions or try Chrome.",
  "audio-capture":
    "No microphone available. Check your input device and close other recording apps.",
  "language-not-supported":
    "This voice language is unavailable. Select another language.",
  network:
    "Speech service unavailable. Check your internet connection and try again.",
};

// One manual recording can span several browser recognition sessions.
export function createDictation({
  language,
  initial,
  track,
  names = [],
  onText,
  onStatus,
  onFinish,
}) {
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  let current, timer, watchdog;
  let stopped = false;
  let closed = false;
  let failures = 0;
  let hints = names.length > 0;
  let transcript = initial.trim();

  function finish(error, silent = false) {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    clearTimeout(watchdog);
    const rec = current;
    current = null;
    rec?.abort?.();
    if (!silent) onFinish(error);
  }

  function start() {
    if (closed || stopped) return;
    const prefix = transcript;
    onStatus("Starting microphone...");
    try {
      const rec = new Recognition();
      current = rec;
      rec.lang = language;
      rec.maxAlternatives = 5;
      if (hints && "phrases" in rec && window.SpeechRecognitionPhrase) {
        try {
          rec.phrases = names.map(
            ({ name }) => new window.SpeechRecognitionPhrase(name, 4),
          );
        } catch {
          hints = false;
        }
      }
      rec.continuous = true;
      rec.interimResults = true;
      let retry = "";
      rec.onstart = () => {
        if (rec === current && !stopped) onStatus("Listening...");
      };
      rec.onresult = (event) => {
        if (rec !== current) return;
        failures = 0;
        // Interim results replace the current session's draft, never earlier speech.
        const words = [];
        const corrections = [];
        for (const result of Array.from(event.results)) {
          const phrase = recognizeWords(
            result,
            names,
            [prefix, ...words].join(" "),
            corrections,
          );
          if (phrase) words.push(phrase);
        }
        if (!words.length) return;
        transcript = [prefix, ...words].filter(Boolean).join(" ");
        onText(
          transcript,
          Array.from(event.results).every((result) => result.isFinal),
          corrections,
        );
        if (!stopped) onStatus("Listening...");
      };
      function ended() {
        if (rec !== current) return;
        current = null;
        clearTimeout(watchdog);
        if (stopped) return finish();
        if (retry && ++failures > 3)
          return finish(errors[retry] || "Voice input interrupted. Try again.");
        onStatus(
          retry ? "Reconnecting microphone..." : "Resuming listening...",
        );
        timer = setTimeout(start, retry ? 600 * failures : 250);
      }
      rec.onend = ended;
      rec.onerror = ({ error }) => {
        if (rec !== current || stopped) return;
        if (error === "phrases-not-supported" && hints) {
          hints = false;
          ended();
          return;
        }
        if (!["no-speech", "network", "aborted"].includes(error)) {
          return finish(errors[error] || "Microphone error: " + error);
        }
        retry = error === "no-speech" ? "" : error;
        clearTimeout(watchdog);
        watchdog = setTimeout(() => {
          if (rec === current) {
            ended();
            rec.abort?.();
          }
        }, 1200);
      };
      if (track) rec.start(track);
      else rec.start();
    } catch (error) {
      finish(
        error.name === "NotAllowedError"
          ? errors["not-allowed"]
          : "Unable to start the microphone. Check permissions and try again.",
      );
    }
  }

  function stop() {
    if (closed || stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(watchdog);
    if (!current) return finish();
    onStatus("Finishing transcript...");
    // Allow the final recognition event before releasing the editable draft.
    watchdog = setTimeout(() => finish(), 1800);
    try {
      current.stop();
    } catch {
      finish();
    }
  }

  return { start, stop, cancel: () => finish(null, true) };
}

// Manual dictation owns its input. Voice calls manage the input per turn.
export function createMicSession(options) {
  let context,
    stream,
    session,
    closed = false;
  function release() {
    closed = true;
    stream?.close();
    context?.close();
  }
  function finish(error) {
    if (closed) return;
    release();
    options.onFinish(error);
  }
  async function start() {
    options.onStatus("Connecting microphone...");
    if (window.AudioContext && navigator.mediaDevices?.getUserMedia) {
      try {
        context = new AudioContext({ sampleRate: 48000 });
        await context.resume();
        if (closed) return;
        stream = await openRoomMic(context, { current: null });
        if (closed) {
          stream.close();
          return;
        }
      } catch (error) {
        if (closed) return;
        if (error.name === "NotAllowedError")
          return finish(errors["not-allowed"]);
        if (error.name === "NotFoundError")
          return finish(errors["audio-capture"]);
      }
    }
    session = createDictation({
      ...options,
      track: stream?.track,
      onFinish: finish,
    });
    session.start();
  }
  return {
    start,
    stop() {
      if (session) session.stop();
      else finish();
    },
    cancel() {
      session?.cancel();
      release();
    },
  };
}
