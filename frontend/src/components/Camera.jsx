import { useEffect, useRef, useState } from "react";
import { saveExpression } from "../services/api";

let model;
async function classifier() {
  const { Human } = await import("@vladmandic/human");
  const off = { enabled: false };
  return new Human({
    modelBasePath: "/models/",
    cacheSensitivity: 0,
    face: {
      detector: { maxDetected: 2 },
      iris: off,
      description: off,
      emotion: { enabled: true, skipFrames: 0, skipTime: 0 },
    },
    hand: off,
    body: off,
    object: off,
    gesture: off,
  });
}

export default function Camera({ onSave, title = "Expression check-in" }) {
  const video = useRef(null);
  const session = useRef(null);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [estimate, setEstimate] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  function release() {
    const job = session.current;
    session.current = null;
    clearTimeout(job?.timer);
    job?.stream?.getTracks().forEach((t) => t.stop());
  }
  useEffect(() => release, []);
  function stop() {
    release();
    setActive(false);
    setEstimate(null);
    setStatus("");
  }
  async function start() {
    const job = {};
    session.current = job;
    setStatus("Waiting for permission...");
    setNotice("");
    try {
      if (!navigator.mediaDevices)
        throw Error("Use HTTPS or localhost for camera access.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      if (session.current !== job)
        return stream.getTracks().forEach((t) => t.stop());
      job.stream = stream;
      stream.getVideoTracks()[0].onended = stop;
      video.current.srcObject = stream;
      await video.current.play();
      if (session.current !== job) return;
      setActive(true);
      setStatus("Loading local model...");
      model ??= await classifier();
      while (session.current === job) {
        const result = await model.detect(video.current);
        if (session.current !== job) return;
        if (result.error) throw Error(result.error);
        const faces = result.face;
        const best = faces.length === 1 && faces[0].emotion?.[0];
        const label =
          best &&
          ({ surprise: "SURPRISED", fear: "FEARFUL" }[best.emotion] ||
            best.emotion.toUpperCase());
        setEstimate(
          best ? { label, confidence: best.score, source: "webcam" } : null,
        );
        setStatus(
          !faces.length
            ? "No face visible"
            : faces.length > 1
              ? "Keep just one face in frame"
              : best
                ? "Face visible"
                : "Estimating...",
        );
        await new Promise((resolve) => {
          job.timer = setTimeout(resolve, 500);
        });
      }
    } catch (e) {
      console.error(String(e));
      if (session.current !== job) return;
      stop();
      setNotice(
        {
          NotAllowedError: "Camera permission denied.",
          NotFoundError: "No camera found.",
        }[e.name] ||
          e.message ||
          String(e),
      );
    }
  }
  async function save() {
    setBusy(true);
    const result = await saveExpression(estimate);
    setBusy(false);
    setNotice(result.success ? "Saved to expression history" : result.error);
    if (result.success) onSave?.(result.expression);
  }
  return (
    <section className="ocean">
      <h2>{title}</h2>
      <p>
        Estimates cannot tell how you feel. Video stays on this device. Save
        only the label, model score, source and time for seven days.
      </p>
      <video muted playsInline hidden={!active} ref={video} />
      <p role="status">
        {active ? "Camera active" : "Camera inactive"} · {status}{" "}
        {estimate?.label}{" "}
        {estimate?.confidence != null &&
          Math.round(estimate.confidence * 100) + "%"}
      </p>
      {active || status ? (
        <button onClick={stop}>Stop camera</button>
      ) : (
        <button onClick={start}>Allow camera & analyse</button>
      )}
      <button disabled={!estimate || busy} onClick={save}>
        Save estimate
      </button>
      <p>{notice}</p>
    </section>
  );
}
