import { fetchSpeech } from "./api";

// Use ordinary media playback for Windows voices. Keep browser synthesis for
// explicitly selected device voices, Hindi and offline fallback.
export function readAloud({
  text,
  lang,
  voice,
  artist,
  manual,
  element,
  onEnd,
  onError,
  onStatus,
}) {
  const audio = element || new Audio();
  const synth = window.speechSynthesis;
  const request = new AbortController();
  const clean = text.replace(/[*_`#]/g, "");
  let url,
    line,
    timer,
    closed = false;
  function cancel() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    request.abort();
    if (line) {
      line.onend = line.onerror = line.onstart = null;
      synth.cancel();
    }
    if (url) {
      audio.onended = audio.onerror = audio.onplaying = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
    }
  }
  function done() {
    if (!closed) {
      cancel();
      onEnd();
    }
  }
  function fail() {
    if (!closed) {
      cancel();
      onError(
        "No audio. Check the tab and output device, or choose another voice.",
      );
    }
  }
  function browser() {
    if (closed) return;
    const match =
      voice ||
      synth
        ?.getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (!synth || !match) return fail();
    line = new SpeechSynthesisUtterance(clean);
    line.voice = match;
    line.lang = match.lang;
    line.rate = 0.96;
    line.volume = 1;
    line.onstart = () => {
      clearTimeout(timer);
      onStatus?.("Speaking");
    };
    line.onend = done;
    line.onerror = fail;
    timer = setTimeout(fail, 6500);
    synth.resume?.();
    synth.speak(line);
  }
  async function play() {
    if (manual || !lang.startsWith("en")) return browser();
    const blob = await fetchSpeech(clean, artist, request.signal);
    if (closed) return;
    url = URL.createObjectURL(blob);
    audio.src = url;
    audio.volume = 1;
    audio.muted = false;
    audio.onended = done;
    audio.onerror = fail;
    audio.onplaying = () => onStatus?.("Speaking");
    try {
      await audio.play();
    } catch (e) {
      if (closed) return;
      if (element && e.name === "NotAllowedError")
        onStatus?.("Press Play below to hear the voice.");
      else browser();
    }
  }
  Promise.resolve()
    .then(play)
    .catch(() => {
      if (!closed) {
        if (line) fail();
        else browser();
      }
    });
  return cancel;
}
