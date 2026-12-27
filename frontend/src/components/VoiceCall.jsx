import { readAloud } from "../services/readAloud";
import { findSong, library } from "../services/songRequest";
import { openRoomMic } from "../services/roomMic";
import { useEffect, useRef, useState } from "react";
import { Phone, PhoneOff, Volume2 } from "lucide-react";
import { createDictation } from "../services/dictation";
import "./VoiceCall.css";

// Web Speech has no gender field. Prefer recognizable installed voices,
// and always expose the actual voice name and a manual override.
const presets = {
  Female:
    /\b(female|zira|hazel|heera|neerja|aria|jenny|samantha|karen|susan|veena|sara|swara|sonia|victoria|moira)\b/i,
  Male: /\b(male|david|mark|ravi|prabhat|guy|richard|daniel|alex|fred|george|rishi|ryan|james)\b/i,
};

export default function VoiceCall({
  disabled,
  signedIn,
  language,
  names,
  active,
  send,
  stopReading,
}) {
  const [room, setRoom] = useState(true);
  const [standard, setStandard] = useState(false);
  const meter = useRef(null);
  const player = useRef(null);
  const nextSong = useRef(0);
  const playback = useRef(null);
  const output = useRef(null);
  const dialog = useRef(null);
  const current = useRef(null);
  const [voices, setVoices] = useState([]);
  const [preset, setPreset] = useState("Female");
  const [manual, setManual] = useState("");
  const [lang, setLang] = useState(language);
  const [phase, setPhase] = useState("ready");
  const [status, setStatus] = useState("");
  const [filtered, setFiltered] = useState(false);
  const [choices, setChoices] = useState([]);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [fallback, setFallback] = useState(false);
  const synth = window.speechSynthesis;
  useEffect(() => {
    if (!synth) return;
    const update = () => setVoices(synth.getVoices());
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => {
      synth.removeEventListener?.("voiceschanged", update);
      playback.current?.();
      current.current?.close();
    };
  }, [synth]);
  const options = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(lang.slice(0, 2)),
  );
  const matched = options.filter((v) => presets[preset].test(v.name));
  const singer = preset === "Male" ? "David" : "Zira";
  const selected =
    options.find((v) => v.voiceURI === manual) ||
    matched.find((v) => v.name.includes(singer)) ||
    matched.find((v) => v.lang === lang) ||
    matched[0];
  const supported = Boolean(
    synth &&
    window.SpeechSynthesisUtterance &&
    (window.SpeechRecognition || window.webkitSpeechRecognition) &&
    window.isSecureContext,
  );
  function say(text, onEnd, onError) {
    playback.current?.();
    setStatus("Preparing voice...");
    playback.current = readAloud({
      text,
      lang,
      voice: selected,
      artist: singer,
      manual,
      element: output.current,
      onStatus: setStatus,
      onEnd,
      onError,
    });
  }
  function end() {
    playback.current?.();
    current.current?.close();
    synth?.cancel();
    dialog.current.close();
  }
  function open() {
    stopReading();
    setLang(language);
    setManual("");
    setPhase("ready");
    setStatus("");
    setHeard("");
    setReply("");
    setFallback(false);
    dialog.current.showModal();
  }

  function start() {
    playback.current?.();
    synth.cancel();
    let thread = active;
    let recognitionLang = lang;
    function clearSong() {
      const audio = player.current;
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    }
    function finishSong() {
      if (current.current !== call) return;
      clearSong();
      resume();
    }
    function playSong(track) {
      setPhase("music");
      setStatus(
        (track.artist ? track.artist + " singing " : "Playing ") +
          track.title +
          " - Microphone paused",
      );
      const audio = player.current;
      audio.src = track.src;
      audio.onended = finishSong;
      audio.onerror = () => {
        if (current.current !== call) return;
        clearSong();
        speak("I couldn't play this recording. Please try another file.");
      };
      audio.play().catch((error) => {
        if (current.current === call && error.name === "NotAllowedError")
          setStatus("Press play to start " + track.title);
      });
    }
    let context,
      input,
      generation = 0;
    setStandard(false);
    if (room && navigator.mediaDevices?.getUserMedia && window.AudioContext) {
      try {
        context = new AudioContext({ sampleRate: 48000 });
        context.resume().catch(() => {});
      } catch {
        setStandard(true);
      }
    } else if (room) setStandard(true);
    function release() {
      generation++;
      mic?.cancel();
      input?.close();
      input = null;
    }
    let mic,
      timer,
      last = "";
    // A closed call must never resume after an outstanding chat request.
    const call = {
      finishSong,
      confirm(value) {
        if (!value.trim()) return;
        last = value.trim();
        answer();
      },
      close() {
        playback.current?.();
        clearSong();
        current.current = null;
        clearTimeout(timer);
        release();
        context?.close();
        synth.cancel();
      },
      interrupt() {
        playback.current?.();
        synth.cancel();
        resume();
      },
      pause() {
        clearTimeout(timer);
        release();
        last = "";
        setHeard("");
        setPhase("paused");
        setStatus("Microphone paused");
      },
      resume,
    };
    current.current = call;
    function fail(message) {
      if (current.current !== call) return;
      call.close();
      setPhase("ready");
      setStatus(message);
    }
    function resume() {
      if (current.current !== call) return;
      setPhase("waiting");
      setStatus("Your turn");
      timer = setTimeout(listen, 350);
    }
    async function listen() {
      if (current.current !== call) return;
      last = "";
      setHeard("");
      setPhase("listening");
      const turn = ++generation;
      if (context) {
        setStatus("Connecting microphone...");
        try {
          const stream = await openRoomMic(context, meter);
          if (turn !== generation) {
            stream.close();
            return;
          }
          input = stream;
          setFiltered(stream.filtered);
        } catch (error) {
          if (turn !== generation) return;
          if (error.name === "NotAllowedError")
            return fail(
              "Microphone blocked. Allow access in browser settings.",
            );
          if (error.name === "NotFoundError")
            return fail("No microphone found.");
          context.close();
          context = null;
          setStandard(true);
        }
      }
      mic = createDictation({
        track: input?.track,
        language: recognitionLang,
        names,
        initial: "",
        onStatus: setStatus,
        onText(value, final, corrections) {
          if (lang.startsWith("en") && /[\u0900-\u097f]/.test(value)) {
            clearTimeout(timer);
            if (final) {
              release();
              recognitionLang = "en-US";
              setStatus("English recognition restarted. Please repeat.");
              timer = setTimeout(listen, 1300);
            }
            return;
          }
          last = value;
          setHeard(value);
          clearTimeout(timer);
          if (final && value.trim()) {
            timer = setTimeout(
              () => {
                if (!corrections.length) return answer();
                release();
                setChoices(corrections);
                setPhase("review");
                setStatus("Check the name before sending");
              },
              room ? 1950 : 1250,
            );
          }
        },
        onFinish: (message) =>
          fail(message || "Voice input ended. Start again to reconnect."),
      });
      mic.start();
    }
    async function answer() {
      if (current.current !== call) return;
      release();
      if (last.length > 2000)
        return fail("Please use a shorter turn (under 2,000 characters).");
      setPhase("thinking");
      setStatus("MindCoZ is thinking...");
      setReply("");
      setFallback(false);
      const song = findSong(last, [], nextSong.current);
      if (song) {
        if (song.message) return speak(song.message);
        if (song.builtin) {
          nextSong.current = (library.indexOf(song) + 1) % library.length;
          const artist = selected?.name.match(/David|Zira/i)?.[0] || singer;
          const slug = song.title.toLowerCase().replaceAll(" ", "-");
          return playSong({
            ...song,
            artist,
            src: "/songs/" + slug + "-" + artist + ".wav",
          });
        }
        return playSong(song);
      }
      const result = await send(last, thread, lang);
      if (current.current !== call) return;
      if (!result?.success)
        return fail(
          result?.message || "Could not send your message. Please try again.",
        );
      thread = result.conversation_id;
      setFallback(result.llm_enabled === false);
      speak(result.response);
    }
    function speak(message) {
      setReply(message);
      setPhase("speaking");
      say(message, resume, fail);
    }
    setPhase("speaking");
    say(
      lang === "hi-IN"
        ? "\u0928\u092e\u0938\u094d\u0924\u0947"
        : "Hi, I'm MindCoZ. How can I help?",
      resume,
      fail,
    );
  }

  return (
    <>
      <button className="call-open" disabled={disabled} onClick={open}>
        <Phone size={16} />
        Voice call
      </button>
      <dialog
        className="voice-room"
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          end();
        }}
        aria-label="MindCoZ voice call"
      >
        <div className="call-avatar">
          <Phone size={30} />
        </div>
        <h2>MindCoZ voice call</h2>
        <p role="status">{status}</p>
        <audio
          ref={output}
          controls
          hidden={!status.startsWith("Press Play")}
          aria-label="Spoken reply"
        />
        <audio
          ref={player}
          hidden={phase !== "music"}
          controls
          aria-label="Requested song"
          style={{ width: "100%" }}
        />
        {phase === "listening" &&
          room &&
          (standard ? (
            <small>Using standard microphone</small>
          ) : (
            <label className="room-level">
              {filtered ? "Noise filter on" : "Input level"}{" "}
              <meter ref={meter} min="0" max="60" />
            </label>
          ))}
        {phase === "ready" ? (
          <>
            <p>
              Pause after a sentence to send it automatically. MindCoZ saves
              each turn in this chat. Your browser may process speech online.
            </p>
            <label className="room-choice">
              <input
                type="checkbox"
                checked={room}
                onChange={(e) => setRoom(e.target.checked)}
              />{" "}
              Noise reduction and distant speech
            </label>
            <small>
              Boosts quiet speech where supported and allows longer pauses. May
              pick up nearby conversations.
            </small>
            <div className="call-controls">
              {Object.keys(presets).map((key) => (
                <button
                  key={key}
                  aria-pressed={!manual && preset === key}
                  onClick={() => {
                    setPreset(key);
                    setManual("");
                  }}
                >
                  {key}
                </button>
              ))}
            </div>
            <select
              aria-label="Call language"
              value={lang}
              onChange={(e) => {
                setLang(e.target.value);
                setManual("");
              }}
            >
              <option value="en-IN">English (India)</option>
              <option value="en-US">English (US)</option>
              <option value="hi-IN">Hindi</option>
            </select>
            <select
              aria-label="Device voice"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            >
              <option value="">
                {preset} -{" "}
                {lang.startsWith("en")
                  ? singer
                  : selected?.name || "Hindi device voice"}
              </option>
              {options.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            {!signedIn ? (
              <p>Sign in to call MindCoZ.</p>
            ) : !supported ? (
              <p>
                Use a browser with voice recognition and playback on HTTPS or
                localhost.
              </p>
            ) : (
              <div className="call-controls">
                <button
                  onClick={() => {
                    say(
                      lang === "hi-IN"
                        ? "\u0928\u092e\u0938\u094d\u0924\u0947"
                        : "Hi, I'm MindCoZ. How was your day?",
                      () => setStatus("Preview finished"),
                      setStatus,
                    );
                  }}
                >
                  <Volume2 size={16} />
                  Preview
                </button>
                <button
                  className="start-call"
                  disabled={disabled}
                  onClick={start}
                >
                  Start call
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            {phase === "review" && (
              <div className="call-review">
                <textarea
                  aria-label="Review your words"
                  value={heard}
                  onChange={(e) => setHeard(e.target.value)}
                />
                {choices.map(({ name, heard: original }, i) => (
                  <div key={i}>
                    {heard.includes(original) ? (
                      <button
                        onClick={() => setHeard(heard.replace(original, name))}
                      >
                        Use {name}
                      </button>
                    ) : (
                      <button
                        onClick={() => setHeard(heard.replace(name, original))}
                      >
                        Restore "{original}"
                      </button>
                    )}
                  </div>
                ))}
                <div className="call-controls">
                  <button onClick={() => current.current.resume()}>
                    Say again
                  </button>
                  <button
                    disabled={!heard.trim()}
                    onClick={() => current.current.confirm(heard)}
                  >
                    Send
                  </button>
                </div>
              </div>
            )}
            {phase !== "review" && heard && (
              <p className="caption">You · {heard}</p>
            )}
            {fallback && <small>Gemini unavailable · Local reply</small>}
            {reply && <p className="caption">MindCoZ · {reply}</p>}
            <div className="call-controls">
              {phase === "music" && (
                <button onClick={() => current.current.finishSong()}>
                  Stop song &amp; talk
                </button>
              )}
              {phase === "listening" && (
                <button onClick={() => current.current.pause()}>Mute</button>
              )}
              {phase === "paused" && (
                <button onClick={() => current.current.resume()}>Unmute</button>
              )}
              {phase === "speaking" && (
                <button onClick={() => current.current.interrupt()}>
                  Skip reply
                </button>
              )}
            </div>
          </>
        )}
        <button className="end-call" onClick={end}>
          <PhoneOff size={16} />
          {phase === "ready" ? "Close" : "End call"}
        </button>
      </dialog>
    </>
  );
}
