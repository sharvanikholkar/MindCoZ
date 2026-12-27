import { useRef, useState } from "react";
const tracks = ["Calm · Blue Hour", "Cheerful · First Light"];
export default function Music() {
  const [index, setIndex] = useState(0);
  const audio = useRef(null);
  const [error, setError] = useState("");
  function play(i) {
    setError("");
    setIndex(i);
    audio.current.src = "/track" + i + ".wav";
    audio.current.play().catch((e) => setError(e.message));
  }
  return (
    <section className="ocean music">
      <h2>Listen to Music</h2>
      <p>
        Listen to your favourite calm or cheerful music and enjoy the moment.
      </p>
      {tracks.map((name, i) => (
        <button key={name} aria-pressed={i === index} onClick={() => play(i)}>
          {name}
        </button>
      ))}
      <audio
        controls
        ref={audio}
        src="/track0.wav"
        onEnded={() => play(1 - index)}
        onError={() => setError("Audio unavailable")}
      />
      <button onClick={() => play((index + tracks.length - 1) % tracks.length)}>
        Previous
      </button>
      <button onClick={() => play((index + 1) % tracks.length)}>Next</button>{" "}
      {error}
    </section>
  );
}
