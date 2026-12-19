// Measure at the actual column width so vowel marks and typeface
// participate in the layout. Never change the underlying verse or note range.
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
const chars = (s) =>
  s
    ?.querySelector("div")
    .textContent.replace(
      s.classList.contains("edition") ? /\p{M}/gu : /[^א-ת ]/g,
      "",
    ).length || 0;
const sum = (a) => a.reduce((n, x) => n + x, 0);
const need = (s) =>
  s.querySelector("div").offsetHeight +
  (s.querySelector("h3")?.offsetHeight || 0) +
  4;
const budget = (nodes, height, gap) => height - gap * (nodes.length - 1);

// Give short works their complete height first. Split the remaining space
// between longer entries, keeping a readable opening of each one in view.
function heights(needs, available) {
  const min = Math.min(72, Math.floor(available / needs.length));
  const result = needs.map((n) => Math.min(n, min));
  let free = available - sum(result);
  while (free > 0) {
    const open = needs
      .map((n, i) => (n > result[i] ? i : -1))
      .filter((i) => i >= 0);
    if (!open.length) {
      result[needs.indexOf(Math.max(...needs))] += free;
      break;
    }
    const share = Math.ceil(free / open.length);
    for (const i of open) {
      const added = Math.min(share, needs[i] - result[i], free);
      result[i] += added;
      free -= added;
    }
  }
  return result;
}
function fitFont(node, initial, max, available, measure) {
  // Grow until the next line would force an unnecessary continuation.
  const apply = (size) => {
    node.style.fontSize = size + "px";
    return measure();
  };
  let low = initial,
    high = max;
  const used = apply(low);
  if (used >= available || low >= high) return;
  let size = Math.min(
    high,
    low * Math.sqrt(available / Math.max(1, used)) * 1.02,
  );
  for (let pass = 0; pass < 6; pass++) {
    if (apply(size) <= available) low = size;
    else high = size;
    if (high - low < 0.25) break;
    size = (low + high) / 2;
  }
  node.style.fontSize = low + "px";
}
function splitColumns(left, sections, height, gap, font) {
  if (!sections.length) return;
  // Balance the columns by estimated ink, limiting the contribution of
  // exceptionally long works that will continue on subsequent pages.
  const costs = sections.map((s) =>
    Math.min(chars(s) + 95, Math.max(800, 6500 / sections.length)),
  );
  let split = sections.length,
    best = Infinity;
  for (let i = 1; i < sections.length; i++) {
    const diff =
      Math.abs(sum(costs.slice(0, i)) - sum(costs.slice(i))) +
      Math.abs(i * 2 - sections.length) * 150;
    if (diff < best) {
      best = diff;
      split = i;
    }
  }
  const columns = [sections.slice(0, split), sections.slice(split)].filter(
    (c) => c.length,
  );
  const weights = columns.map((group) => sum(group.map((s) => chars(s) + 50)));
  // A pair of short glosses above one long work is better read across
  // the page than as a large type column alongside a small type column.
  if (
    columns.length === 2 &&
    Math.min(...weights) < 650 &&
    Math.max(...weights) > Math.min(...weights) * 3.5
  ) {
    columns.splice(0, 2, sections);
  }
  const capacity = (left.clientWidth * height) / (font * font * 1.1);
  const visible = weights.map((w) => Math.min(w, capacity));
  const ratio = clamp(visible[0] / sum(visible), 0.37, 0.63);
  // Measure each stack in its final track. Unplaced siblings would otherwise
  // shift it to the opposite column during the first measurement.
  left.replaceChildren();
  left.style.gridTemplateColumns =
    columns.length === 1 ? "1fr" : ratio + "fr " + (1 - ratio) + "fr";
  for (const group of columns) {
    const col = document.createElement("div");
    col.className = "stack";
    col.append(...group);
    left.append(col);
    const space = budget(group, height, gap);
    fitFont(col, font, font * 2.15, space, () => sum(group.map(need)));
    const sizes = heights(group.map(need), space);
    col.style.gridTemplateRows = sizes.map((h) => h + "px").join(" ");
  }
}
export function layout(right, left, top, extra, works) {
  const rashi = right.querySelector("#work2");
  const base = top.querySelector(".base"),
    translation = top.querySelector(".translation");
  // Reuse the same selectable DOM, including during fullscreen transitions.
  for (const node of works) left.append(node);
  left.querySelectorAll(".stack").forEach((node) => node.remove());
  extra.remove();
  for (const node of [left, right, top, extra, rashi, base, translation].filter(
    Boolean,
  )) {
    node.style.removeProperty("grid-template-columns");
    node.style.removeProperty("grid-template-rows");
    node.style.removeProperty("font-size");
  }
  const desktop = innerWidth > 950 && right.clientHeight > 380;
  document.body.classList.toggle("flow", desktop);
  const font = parseFloat(getComputedStyle(left).fontSize);
  const height = left.clientHeight - 15,
    gap = 7;
  const pageArea = left.clientWidth * 0.94 * height;
  const capacity = pageArea / (font * font * 0.53);
  const remaining = works.slice();
  // Move commentary below Rashi when the facing leaf has enough material.
  let n = works.length >= 5 ? (works.length % 2 ? 1 : 2) : 0;
  if (desktop) {
    const rightLoad = chars(base) * 4 + chars(translation) + chars(rashi);
    const surplus = sum(works.map(chars)) - rightLoad;
    n = works.length >= 5 ? 1 : 0;
    if (works.length >= 6 && surplus > capacity * 0.4) n = 2;
    if (works.length >= 3 && surplus > capacity * 0.5) n = Math.max(n, 1);
    if (rightLoad > capacity && surplus < 0) n = 0;
  }
  if (n) {
    for (let i = 0; i < n; i++) {
      let pick = 0;
      if (desktop && chars(remaining[0]) < capacity * 0.09)
        pick = remaining.findIndex((s) => chars(s) >= capacity * 0.09);
      const [node] = remaining.splice(Math.max(0, pick), 1);
      extra.append(node);
    }
    right.append(extra);
  }
  right.classList.toggle("withExtra", !!n);
  right.classList.toggle("withRashi", !!rashi);
  left.classList.toggle("single", remaining.length === 1);
  if (!desktop) return;
  document.body.classList.add("measuring");
  try {
    splitColumns(left, remaining, height, gap, font);
    const extras = Array.from(extra.children);
    if (n === 2) {
      const fraction = clamp(
        chars(extras[0]) / Math.max(1, sum(extras.map(chars))),
        0.32,
        0.68,
      );
      extra.style.gridTemplateColumns =
        fraction + "fr " + (1 - fraction) + "fr";
    }
    const rows = [top, rashi, ...(n ? [extra] : [])].filter(Boolean);
    const space = budget(rows, height, gap);
    const topNeed = () =>
      Math.max(need(base), translation ? need(translation) : 0);
    const extraNeed = () => Math.max(...extras.map(need));
    const needs = () =>
      rows.map((node) =>
        node === top ? topNeed() : node === extra ? extraNeed() : need(node),
      );
    // Let the verse dominate the top, matching the translation to its depth.
    const target =
      space * (rows.length === 1 ? 1 : rows.length === 2 ? 0.68 : 0.4);
    fitFont(base, font * 1.62, font * 2.65, target, () => need(base));
    if (translation) {
      const ratio = clamp(
        (chars(base) * 3.3) / (chars(base) * 3.3 + chars(translation)),
        0.6,
        0.74,
      );
      top.style.gridTemplateColumns = ratio + "fr " + (1 - ratio) + "fr";
      fitFont(
        translation,
        font,
        font * 1.85,
        Math.min(need(base), target),
        () => need(translation),
      );
    }
    if (rashi)
      fitFont(rashi, font, font * 1.85, space * (n ? 0.28 : 0.36), () =>
        need(rashi),
      );
    if (n)
      fitFont(
        extra,
        font,
        font * 1.85,
        space * (rashi ? 0.3 : 0.42),
        extraNeed,
      );
    const demand = needs();
    const minOther = Math.min(
      space * 0.25,
      Math.max(85, space * (rows.length === 2 ? 0.27 : 0.19)),
    );
    let upper = clamp(
      demand[0],
      space * 0.18,
      space - minOther * (rows.length - 1),
    );
    if (sum(demand) < space) upper += space - sum(demand);
    upper = Math.min(upper, space - minOther * (rows.length - 1));
    upper = Math.round(upper);
    const sizes =
      rows.length === 1
        ? [space]
        : [upper, ...heights(demand.slice(1), space - upper)];
    fitFont(base, font * 1.46, font * 3.2, sizes[0], () => need(base));
    if (translation)
      fitFont(translation, font * 0.94, font * 2.2, sizes[0], () =>
        need(translation),
      );
    if (rashi) fitFont(rashi, font, font * 1.85, sizes[1], () => need(rashi));
    if (n) fitFont(extra, font, font * 1.85, sizes.at(-1), extraNeed);
    right.style.gridTemplateRows = sizes.map((h) => h + "px").join(" ");
  } finally {
    document.body.classList.remove("measuring");
  }
}
