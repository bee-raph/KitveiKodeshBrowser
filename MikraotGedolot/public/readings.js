// References are zero-based [book, first chapter, first verse, last chapter, last verse].
export function contains([i, c, v, end, last], book, chapter, verse) {
  return (
    book === i &&
    chapter >= c &&
    chapter <= end &&
    (chapter !== c || verse >= v) &&
    (chapter !== end || verse <= last)
  );
}
export function readingAt(readings, key, index, part = 0, variant = null) {
  if (
    ![
      "torah",
      "ashkenaz",
      "sepharad",
      "chabad",
      "yemen",
      "italy",
      "tunis",
      "iraq",
      "romaniote",
    ].includes(key)
  )
    return null;
  const entry = readings[index];
  const choice = entry?.variants?.[variant];
  if (variant != null && !choice) return null;
  const parts = choice?.[key] ?? entry?.[key];
  if (!parts?.[part]) return null;
  return {
    key,
    index,
    part,
    variant,
    name: entry.name,
    opening: !!entry.openings?.includes(key),
    parts,
    range: parts[part],
  };
}
export function adjacent(readings, reading, forward) {
  const { key, index, part } = reading;
  return readingAt(
    readings,
    key,
    index,
    part + (forward ? 1 : -1),
    reading.variant,
  );
}
export function readingLimits(reading, chapter) {
  if (!reading) return [0, Infinity];
  const [, start, v, end, last] = reading.range;
  return [
    chapter === start ? v : 0,
    !reading.opening && chapter === end ? last : Infinity,
  ];
}
