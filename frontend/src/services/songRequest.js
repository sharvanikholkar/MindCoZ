export const library = [
  "Paper Boats",
  "Sunny Shoes",
  "Moon Garden",
  "One More Page",
  "Rainy Window",
  "Open Sky",
].map((title) => ({ title, builtin: true }));

const normalize = (value) =>
  value
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

// Resolve music requests locally so file names never enter a chat request.
export function findSong(text, files, nextIndex = 0) {
  const command = normalize(text).replace(
    /^(?:(?:please|can you|could you|would you|mindcoz) )+/,
    "",
  );
  if (
    /^(?:what songs (?:do you know|can you sing|are available)|list (?:your |the )?songs|song library)$/.test(
      command,
    )
  )
    return {
      message:
        "I can sing " +
        library.map((song) => song.title).join(", ") +
        ". Ask for a title or say sing me a song.",
    };
  if (
    /^(?:next song|another song|one more song|sing|sing another|sing something|sing for me|sing a song for me)$/.test(
      command,
    )
  )
    return library[nextIndex % library.length];
  const match = command.match(/^(play|sing)(?: me)?(?: (.+))?$/);
  if (!match) return null;
  let query = (match[2] || "").replace(/ (?:for me|please)$/, "");
  if (
    match[1] === "play" &&
    (!query ||
      /^(?:a game|games|chess|football|cricket|a role|with me|along)\b/.test(
        query,
      ))
  )
    return null;
  const generic =
    /^(?:(?:a|any|some|the|one|another|next) )?(?:song|songs|music|something|track)$/.test(
      query,
    );
  query = query.replace(
    /^(?:(?:a|the) )?(?:song|track) (?:called |named )?/,
    "",
  );
  if (generic || !query) return library[nextIndex % library.length];
  query = query
    .replace(/^(?:the song |a song )/, "")
    .replace(/ (?:song|please)$/, "");
  const tracks = files.map((file) => ({
    file,
    title: file.name.replace(/\.[^.]+$/, ""),
  }));
  if (match[1] === "play")
    tracks.push(
      { title: "Blue Hour", src: "/track0.wav" },
      { title: "First Light", src: "/track1.wav" },
    );
  tracks.push(...library);
  const exact = tracks.find((t) => normalize(t.title) === query);
  if (exact) return exact;
  const partial = tracks.filter((t) =>
    (" " + normalize(t.title) + " ").includes(" " + query + " "),
  );
  if (partial.length === 1) return partial[0];
  return {
    message: partial.length
      ? "Several titles match. Please say the full song title."
      : "I don't have that title. Say list songs to hear the available choices.",
  };
}
