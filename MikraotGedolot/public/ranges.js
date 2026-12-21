// Group by verse, keeping the same ranges across zoom, filters and note edits.
export function ranges(rows) {
  let starts = [0],
    weight = 0,
    comments = 0;
  for (const [v, r] of rows.entries()) {
    if (
      comments &&
      v - starts.at(-1) >= 2 &&
      (weight > 1550 || comments > 6000 || v - starts.at(-1) >= 9) &&
      v < rows.length - 1
    ) {
      starts.push(v);
      weight = comments = 0;
    }
    for (const [k, a] of Object.entries(r)) {
      // Optional additions must never change existing spread boundaries.
      if (+k >= 18) continue;
      const length = a
        .join("")
        .replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]/g, "").length;
      if ([0, 1, 2, 12].includes(+k)) weight += length * (+k === 0 ? 3 : 1);
      else comments += length;
    }
  }
  if (!comments && starts.length > 1) starts.pop();
  return [...starts, rows.length];
}
