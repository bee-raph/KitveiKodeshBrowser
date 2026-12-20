import { patterns, starts } from "./weekly-data.js";

const first = Date.UTC(1900, 0, 6), week = 7 * 86400000;

function route(code) {
  if (code >= 100) return { index: 85, variant: code - 100 };
  return { index: code, variant: code === 92 || code === 94 ? 1 : null };
}

// The date picker encodes local civil dates at UTC midnight, including Saturday.
export function weekly(day) {
  if (!Number.isFinite(day) || day < Date.UTC(1900, 0, 1) || day >= Date.UTC(2201, 0, 1))
    return null;
  const n = Math.ceil((day - first) / week);
  const [start, il, abroad] = starts.findLast(([i]) => i <= n);
  return {
    saturday: first + n * week,
    israel: route(patterns[il][n - start]),
    diaspora: route(patterns[abroad][n - start]),
  };
}
