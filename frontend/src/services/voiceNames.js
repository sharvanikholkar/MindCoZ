const intro =
  /(?:\b(?:my|his|her|their) name is|\b(?:i am|i'm|this is|my friend|my brother|my sister|my classmate|my teacher|my cousin|i met|i called|i saw|her friend|his friend|talking to|spoke to|talked to|named|say hello to|hi|hey|hello))[, ]+$/i;

export function parseNames(value) {
  return value
    .split(",")
    .slice(0, 24)
    .map((entry) => {
      const [name, heard] = entry.split("=").map((part) => part.trim());
      return { name, heard };
    })
    .filter(({ name }) => name && name.length <= 60);
}

// Only change the disputed words. Preserve the rest of the best transcript.
export function recognizeWords(result, names, prefix, corrections = []) {
  let text = result[0].transcript.trim();
  if (!names.length) return text;
  const options = Array.from(result, (item) =>
    item.transcript.trim().split(/\s+/),
  );
  const words = options[0];
  const clean = (word) =>
    word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "").toLowerCase();
  return words
    .map((word, i) => {
      const token = clean(word);
      const exact = names.find((n) => n.name.toLowerCase() === token);
      const before = [prefix, ...words.slice(0, i)].join(" ").trim() + " ";
      const after = words.slice(i + 1).join(" ");
      const personal =
        intro.test(before) &&
        !/^(?:provider|desk|center|centre|station|department|team|manager|request|charge|support|is|was)\b/i.test(
          after,
        );
      let match = exact;
      if (!match && personal) {
        match = names.find((n) => n.heard?.toLowerCase() === token);
        if (!match) {
          for (const option of options.slice(1)) {
            if (option.length !== words.length) continue;
            if (
              option.some(
                (part, j) => j !== i && clean(part) !== clean(words[j]),
              )
            )
              continue;
            match = names.find(
              (n) => n.name.toLowerCase() === clean(option[i]),
            );
            if (match) break;
          }
        }
      }
      // Only suggest a substitution outside an introduction. "Customer service"
      // and similar ordinary phrases should pass through unchanged.
      const alias = names.find((n) => n.heard?.toLowerCase() === token);
      const ambiguous =
        alias &&
        !match &&
        !/\b(?:customer|the|a|public|internet|phone|delivery|bus|train|good|bad|poor|great|your|our|this|their)\s+$/i.test(
          before,
        ) &&
        !/^(?:provider|desk|center|centre|station|department|team|manager|request|charge|support)\b/i.test(
          after,
        );
      if ((match && !exact) || ambiguous) {
        corrections.push({ heard: word, name: (match || alias).name });
      }
      return match
        ? word.replace(/[\p{L}][\p{L}\p{M}'-]*/u, () => match.name)
        : word;
    })
    .join(" ");
}
