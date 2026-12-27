import { PitchDetector } from "pitchy";
import { requestSinging } from "./api";

export async function singTrack(file, lyrics, voice, signal) {
  if (!lyrics)
    throw new Error(
      "Add a matching timed lyrics file (.lrc) with the same title as your audio.",
    );
  if (lyrics.size > 150000 || file.size > 80000000)
    throw new Error("Choose a smaller song file.");
  const rows = [];
  for (const line of (await lyrics.text()).split(/\r?\n/)) {
    const text = line.replace(/\[[^\]]+\]/g, "").trim();
    for (const m of line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) {
      rows.push({
        start: Math.round((Number(m[1]) * 60 + Number(m[2])) * 100),
        text,
      });
    }
  }
  rows.sort((a, b) => a.start - b.start);
  if (!rows.length)
    throw new Error("Use an LRC file with timestamps such as [00:01.00].");
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const audio = await ctx.decodeAudioData(await file.arrayBuffer());
  if (audio.duration > 360) throw new Error("Choose a song up to six minutes.");
  const samples = audio.getChannelData(0);
  const detector = PitchDetector.forFloat32Array(1024);
  const lines = [];
  let found = 0;
  for (let j = 0; j < rows.length; j++) {
    signal.throwIfAborted();
    const { start, text } = rows[j];
    if (!text || start >= audio.duration * 100) continue;
    const end = Math.min(
      rows[j + 1]?.start ?? Infinity,
      Math.floor(audio.duration * 100),
    );
    const pitch = [];
    for (let i = start; i < end; i++) {
      const offset = Math.max(0, i * 160 - 512);
      if (offset + 1024 > samples.length) break;
      const [f, clarity] = detector.findPitch(
        samples.subarray(offset, offset + 1024),
        16000,
      );
      const value =
        clarity > 0.78 && f >= 70 && f <= 1000 ? Math.round(f * 10) / 10 : 0;
      if (value) found++;
      pitch.push(value);
    }
    if (pitch.length) lines.push({ text, pitch, start });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (!found)
    throw new Error("No clear melody detected. Try a vocals-only recording.");
  return requestSinging({ voice, lines }, signal);
}
