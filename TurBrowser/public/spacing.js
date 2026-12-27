// Display-only layout. Source intervals and page boundaries are immutable.
function rebalanceOpening(rows, [n, center, top], texts, words) {
  const block = rows.filter((r) => r[5] === 0 && r[4] === n && r[1] > top);
  if (!block.length || block[0][1] - top < 100) return;
  // Stop at a change in column shape. Do not move a wider continuation
  // through a commentary, or join text across missing source intervals.
  const baseWidth = block[0][2] - block[0][0];
  const group = [];
  for (const row of block) {
    if (
      group.length &&
      (Math.abs(row[2] - row[0] - baseWidth) > 120 ||
        row[1] - group.at(-1)[1] > 58 ||
        row[1] <= group.at(-1)[1] ||
        row[6][0][0] !== group.at(-1)[6].at(-1)[0] ||
        row[6][0][1] !== group.at(-1)[6].at(-1)[2])
    )
      break;
    group.push(row);
  }
  const index = rows.indexOf(group[0]);
  if (group.some((r, i) => r !== rows[index + i])) return;
  const parts = group.flatMap((r) => r[6]);
  const [j, a] = parts[0];
  let end = a;
  for (const [id, from, to] of parts) {
    if (id !== j || from !== end) return;
    end = to;
  }
  const bottom = group.at(-1)[1];
  const start = top + 65;
  let left = center - 342,
    right = center + 342;
  for (const r of rows) {
    if (group.includes(r) || r[1] < start - 48 || r[1] > bottom + 41) continue;
    if (r[2] < center) left = Math.max(left, r[2] + 28);
    else if (r[0] > center) right = Math.min(right, r[0] - 28);
    else return;
  }
  if (right - left < 400) return;
  const src = words(texts[n].Tur[j]);
  const offsets = [0];
  for (const word of src.slice(a, end))
    offsets.push(offsets.at(-1) + word.length + 1);
  const length = offsets.at(-1);
  const count = Math.max(
    group.length,
    Math.min(
      1 + Math.floor((bottom - start) / 49),
      // Allow about 34 Hebrew characters across a full Tur column.
      Math.round(length / ((right - left) / 20)),
      end - a,
    ),
  );
  const step = count === 1 ? 0 : Math.min(56, (bottom - start) / (count - 1));
  if (count > 1 && step < 42) return;
  // Choose complete word breaks near equal line lengths, with no skipped words.
  const replacement = [];
  let i = 0;
  for (let line = 0; line < count; line++) {
    const target = offsets[i] + (length - offsets[i]) / (count - line);
    let next = i + 1;
    while (
      next < end - a - (count - line - 1) &&
      Math.abs(offsets[next + 1] - target) < Math.abs(offsets[next] - target)
    )
      next++;
    if (line === count - 1) next = end - a;
    replacement.push([
      left,
      Math.round(start + line * step),
      right,
      22,
      n,
      0,
      [[j, a + i, a + next]],
    ]);
    i = next;
  }
  rows.splice(index, group.length, ...replacement);
}

// Reflow only the narrow side columns left behind by a short Tur block.
// A group never crosses a source gap, segment, siman, column or work.
function closeOpening(rows, header, texts, words, audit) {
  const center = header.center;
  const bottom = Math.max(
    ...rows.filter((r) => !r[5]).map((r) => r[1]),
    ...header.chapters.map((c) => c[2]),
  );
  if (!Number.isFinite(bottom)) return rows;
  const floor = Math.min(
    ...header.works.filter((w) => w[0] >= 3).map((w) => w[2]),
  );
  const below = rows.filter(
    (r) => r[1] >= bottom + 43 && r[1] < floor && (r[5] === 1 || r[5] === 2),
  );
  const replacements = new Map();
  for (const sign of [-1, 1]) {
    const inColumn = (r) =>
      sign === 1 ? r[0] >= center + 7 : r[2] <= center - 7;
    const side = below.filter(inColumn).sort((a, b) => a[1] - b[1]);
    const narrow = (r) =>
      sign === 1 ? r[0] > center + 235 : r[2] < center - 235;
    const end = side.findIndex((r) => !narrow(r));
    const run = side.slice(0, end < 0 ? side.length : end);
    if (!run.length) continue;
    // A single short baseline can share a break with its own next line.
    // Only extend over a consecutive interval in the same source segment.
    if (run.length === 1) {
      const [a, b] = side;
      if (
        !b ||
        b[5] !== a[5] ||
        b[4] !== a[4] ||
        b[1] - a[1] > 54 ||
        a[6].length !== 1 ||
        b[6].length !== 1 ||
        a[6][0][0] !== b[6][0][0] ||
        a[6][0][2] !== b[6][0][1] ||
        b[2] - b[0] < 610
      )
        continue;
      run.push(b);
    }
    const work = run[0][5];
    const label = header.works.find(
      ([k, x]) => k === work && sign * (x - center) > 0,
    );
    const next = side[end];
    if (
      !label ||
      run.some((r) => r[5] !== work) ||
      (next && next[5] !== work)
    ) {
      audit?.push("ambiguous column");
      continue;
    }
    const edge =
      next && next[2] - next[0] > 610
        ? sign === 1
          ? next[0]
          : next[2]
        : center + sign * 20;
    const left = sign === 1 ? edge : Math.min(...run.map((r) => r[0]));
    const right = sign === 1 ? Math.max(...run.map((r) => r[2])) : edge;
    if (
      right - left < 555 ||
      run.some(
        (r, i) => i && rows.indexOf(r) !== rows.indexOf(run[i - 1]) + 1,
      ) ||
      rows.some(
        (r) =>
          !run.includes(r) &&
          r[1] > run[0][1] - 34 &&
          r[1] < run.at(-1)[1] + 34 &&
          r[2] > left &&
          r[0] < right,
      )
    ) {
      audit?.push("uncertain geometry");
      continue;
    }
    const groups = [];
    for (const row of run) {
      const prev = groups.at(-1)?.at(-1);
      if (
        !prev ||
        prev[4] !== row[4] ||
        row[6].length !== 1 ||
        prev[6].length !== 1 ||
        prev[6][0][0] !== row[6][0][0] ||
        prev[6][0][2] !== row[6][0][1] ||
        row[1] - prev[1] > 54
      )
        groups.push([]);
      groups.at(-1).push(row);
    }
    let saved = 0;
    for (const group of groups) {
      const first = group[0],
        n = first[4];
      if (group.length < 2) {
        replacements.set(first, [
          [first[0], first[1] - saved, ...first.slice(2)],
        ]);
        continue;
      }
      const [j, a] = first[6][0],
        b = group.at(-1)[6][0][2];
      const src = words(texts[n][work === 1 ? "Beit Yosef" : "Bach"][j]);
      const offsets = [0];
      for (const word of src.slice(a, b))
        offsets.push(offsets.at(-1) + word.length + 1);
      const count = Math.min(
        group.length,
        b - a,
        Math.max(
          Math.ceil(
            group.reduce((sum, r) => sum + r[2] - r[0], 0) /
              (right - left + 40),
          ),
          Math.round((offsets.at(-1) * 14) / (right - left)),
        ),
      );
      const expanded = [];
      let start = 0;
      for (let i = 0; i < count; i++) {
        const target =
          offsets[start] + (offsets.at(-1) - offsets[start]) / (count - i);
        let stop = start + 1;
        while (
          stop < b - a - (count - i - 1) &&
          Math.abs(offsets[stop + 1] - target) <
            Math.abs(offsets[stop] - target)
        )
          stop++;
        if (i === count - 1) stop = b - a;
        expanded.push([
          left,
          group[i][1] - saved,
          right,
          first[3],
          n,
          work,
          [[j, a + start, a + stop]],
        ]);
        start = stop;
      }
      saved += group.at(-1)[1] - group[count - 1][1];
      for (const r of group) replacements.set(r, []);
      replacements.set(first, expanded);
      audit?.push("reflow");
    }
    if (groups.every((group) => group.length === 1))
      audit?.push("source boundary");
    // Move the same column up until a full-width line or a lower title.
    // Do not move through any unrelated passage.
    for (const r of side.slice(run.length)) {
      if (
        !saved ||
        r[5] !== work ||
        rows.some(
          (t) =>
            !side.includes(t) &&
            t[1] > r[1] - saved - 34 &&
            t[1] <= r[1] &&
            t[0] < r[2] &&
            t[2] > r[0],
        )
      )
        break;
      replacements.set(r, [[r[0], r[1] - saved, ...r.slice(2)]]);
    }
  }
  return rows.flatMap((r) => replacements.get(r) ?? [r]);
}

function initialLayout(original, header, texts, words, audit) {
  let rows = original.slice();
  for (const chapter of header.chapters)
    rebalanceOpening(rows, chapter, texts, words);
  rows = closeOpening(rows, header, texts, words, audit);
  // Close empty bands above lower commentary headings only when the
  // whole page is blank there. Shift every column below the cut together.
  const labels = [...header.works, ...header.chapters];
  const heights = [
    header.top,
    ...rows.map((r) => r[1]),
    ...labels.map((r) => r[2]),
  ];
  const bottom = Math.max(
    ...header.chapters.map((c) => c[2]),
    ...rows.filter((r) => !r[5]).map((r) => r[1]),
  );
  const cuts = [
    ...new Set([
      ...header.works.filter(([k]) => k >= 3).map((w) => w[2]),
      ...rows
        .filter((r) => Number.isFinite(bottom) && r[5] && r[1] > bottom)
        .map((r) => r[1]),
    ]),
  ]
    .map((y) => [y, y - Math.max(0, ...heights.filter((v) => v < y)) - 65])
    .filter(([, gap]) => gap > 0);
  if (cuts.length) audit?.push("band");
  if (!cuts.length) return { rows, header };
  const shift = (y) =>
    cuts.reduce((v, [cut, gap]) => (y >= cut ? v - gap : v), y);
  const moveLabel = ([k, x, y]) => [k, x, shift(y)];
  return {
    rows: rows.map(([x, y, ...rest]) => [x, shift(y), ...rest]),
    header: {
      ...header,
      works: header.works.map(moveLabel),
      chapters: header.chapters.map(moveLabel),
    },
  };
}
// Only revisit long gaps. A chapter heading reserves its own center band.
function tighten({ rows, header }, audit) {
  const mid = header.center;
  const tur = rows.filter((r) => !r[5]).sort((a, b) => a[1] - b[1]);
  if (!tur.length) return { rows, header };
  const bottom = tur.at(-1)[1];
  const labels = [...header.works, ...header.chapters];
  const next = Math.min(
    ...rows
      .filter((r) => r[1] > bottom && r[0] < mid + 175 && r[2] > mid - 175)
      .map((r) => r[1]),
    ...header.works.filter((w) => w[2] > bottom).map((w) => w[2]),
  );
  if (!Number.isFinite(next) || next - bottom <= 115) return { rows, header };
  const chapter = Math.min(
    ...header.chapters.filter((c) => c[2] > bottom).map((c) => c[2]),
  );
  const moved = new Map();
  // Left-hand Hebrew line endings can be inset to the new inner margin
  // without stretching short passages or changing any source boundaries.
  const limit = next;
  const nearHeading = (y) =>
    header.chapters.some((c) => Math.abs(c[2] - y) < 50);

  for (const r of rows) {
    const [x, y, z, , n, k] = r;
    if (
      y < bottom + 43 ||
      y >= limit ||
      nearHeading(y) ||
      z > mid - 175 ||
      (k !== 1 && k !== 2)
    )
      continue;
    if (!header.works.some(([work, c]) => work === k && c < mid)) continue;
    if (
      rows.some(
        (t) =>
          t !== r &&
          Math.abs(t[1] - y) < 34 &&
          t[2] > z + 6 &&
          t[0] < mid &&
          (t[5] !== k || t[2] > mid - 175),
      )
    )
      continue;
    const edge = mid - 22;
    moved.set(r, [x, y, edge, ...r.slice(3)]);
  }
  // A pair of narrow right-column lines can share a baseline only
  // where their word indices touch inside one commentary segment.
  const omitted = new Set();
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i],
      b = rows[i + 1];
    if (
      a[1] < bottom + 43 ||
      b[1] >= limit ||
      nearHeading(a[1]) ||
      nearHeading(b[1]) ||
      a[0] < mid + 175 ||
      b[0] < mid + 175 ||
      a[4] !== b[4] ||
      a[5] !== b[5] ||
      ![1, 2].includes(a[5]) ||
      b[1] - a[1] < 28 ||
      b[1] - a[1] > 53 ||
      !header.works.some(([k, x]) => k === a[5] && x > mid) ||
      a[6].length !== 1 ||
      b[6].length !== 1 ||
      a[6][0][0] !== b[6][0][0] ||
      a[6][0][2] !== b[6][0][1] ||
      rows.some(
        (t) => t !== a && t !== b && t[2] > mid && Math.abs(t[1] - a[1]) < 34,
      )
    )
      continue;
    const [j, start] = a[6][0],
      end = b[6][0][2];
    const right = Math.max(a[2], b[2]);
    if (end - start < 8 || a[2] - a[0] + b[2] - b[0] > right - mid + 60)
      continue;
    moved.set(a, [mid + 22, a[1], right, ...a.slice(3, 6), [[j, start, end]]]);
    omitted.add(b);
    i++;
  }
  // Keep consecutive expanded lines together. Never pull a later line
  // past a different work, column, missing passage or heading.
  let prev;
  for (const raw of rows) {
    if (omitted.has(raw)) continue;
    const r = moved.get(raw) ?? raw;
    if (
      prev &&
      r[0] > mid &&
      prev[0] > mid &&
      r[4] === prev[4] &&
      r[5] === prev[5] &&
      r[1] < limit &&
      r[1] - prev[1] > 45 &&
      r[6][0][0] === prev[6].at(-1)[0] &&
      r[6][0][1] === prev[6].at(-1)[2] &&
      !labels.some((c) => c[2] > prev[1] && c[2] <= r[1]) &&
      !rows.some(
        (t) =>
          t !== raw &&
          !omitted.has(t) &&
          !moved.has(t) &&
          t[2] > mid &&
          t[1] > prev[1] &&
          t[1] < r[1],
      )
    ) {
      moved.set(raw, [r[0], prev[1] + 40, ...r.slice(2)]);
    }
    prev = moved.get(raw);
  }
  // Give the last consecutive Tur lines slightly more leading. Keep
  // their original measures, and stop before any heading or side text.
  const stop = Math.min(
    chapter - 62,
    next - 72,
    ...[...moved.values()].map((r) => r[1] - 46),
  );
  let delta = Math.min(90, stop - bottom);
  const block = [];
  for (let i = tur.length - 1; i >= 0 && block.length < 12; i--) {
    const r = tur[i],
      after = block[0];
    if (
      after &&
      (after[4] !== r[4] || after[1] - r[1] > 56 || after[1] - r[1] < 36)
    )
      break;
    if (
      rows.some(
        (t) =>
          t[5] &&
          t[1] > r[1] &&
          t[1] < bottom + delta + 42 &&
          t[2] > r[0] - 6 &&
          t[0] < r[2] + 6,
      )
    )
      break;
    if (labels.some((l) => l[2] > r[1] && l[2] <= bottom)) break;
    block.unshift(r);
  }
  let shift = 0;
  for (const [i, r] of block.entries()) {
    const prev = i
      ? block[i - 1][1]
      : Math.max(
          header.top,
          ...header.chapters.map((c) => c[2]).filter((y) => y < r[1]),
          ...tur.filter((t) => t[1] < r[1]).map((t) => t[1]),
        );
    shift += Math.max(
      0,
      Math.min(8, (i ? 55 : 82) - (r[1] - prev), delta - shift),
    );
    if (shift) moved.set(r, [r[0], r[1] + shift, ...r.slice(2)]);
  }
  if (moved.size) audit?.push("reflow");
  rows = rows.filter((r) => !omitted.has(r)).map((r) => moved.get(r) ?? r);
  // Compact only empty horizontal strips. Retain extra clearance for
  // headings and keep all columns below a strip vertically synchronized.
  const end = bottom + shift;
  const levels = [
    ...new Set([...rows.map((r) => r[1]), ...labels.map((c) => c[2])]),
  ].sort((a, b) => a - b);
  const cuts = [];
  for (let i = 1; i < levels.length && levels[i] <= next; i++) {
    const y = levels[i],
      prev = levels[i - 1];
    if (prev < end || labels.some((c) => c[2] === y || c[2] === prev)) continue;
    const gap = y - prev - 47;
    if (gap > 0) cuts.push([y, gap]);
  }
  if (cuts.length) {
    audit?.push("band");
    const lift = (y) =>
      cuts.reduce((a, [at, gap]) => (y >= at ? a - gap : a), y);
    const move = ([k, x, y]) => [k, x, lift(y)];
    rows = rows.map(([x, y, ...rest]) => [x, lift(y), ...rest]);
    header = {
      ...header,
      chapters: header.chapters.map(move),
      works: header.works.map(move),
    };
  }
  return { rows, header };
}

export function layoutPage(original, header, texts, words, audit) {
  return tighten(initialLayout(original, header, texts, words, audit), audit);
}
