// The lifted corner follows an arc. The crease is the perpendicular
// bisector between its resting position and its current position.
const duration = 680;
let running;
const effects = new Set();
function clearEffects() {
  for (const effect of effects) effect.cancel();
  effects.clear();
}
const crease = document.createElement("div");
crease.className = "crease";
document.body.append(crease);
export function cancelTurn() {
  running?.skipTransition();
  clearEffects();
  running = null;
  delete document.documentElement.dataset.turn;
}
function frames(width, height, back, originX, originY) {
  const front = [],
    reverse = [],
    shade = [],
    light = [];
  const dir = back ? -1 : 1;
  const edge = back ? 0 : width;
  const point = (x, y) => (back ? width - x : x) + "px " + y + "px";
  for (let frame = 0; frame <= 72; frame++) {
    const time = frame / 72;
    const t = time * time * (3 - 2 * time);
    const lift = Math.sin(Math.PI * t);
    const x = 2 * width * t;
    const y = Math.min(height * 0.16, width * 0.22) * lift * (1.25 - 0.65 * t);
    const angle =
      t === 0
        ? Math.atan(
            (Math.min(height * 0.16, width * 0.22) * Math.PI * 1.25) /
              (2 * width),
          )
        : Math.atan2(y, x);
    const bottom = x ? (x * x + y * y) / (2 * x) : 0;
    const top = bottom - height * Math.tan(angle);
    const clip =
      "polygon(" +
      [
        point(top, 0),
        point(width, 0),
        point(width, height),
        point(bottom, height),
      ].join(",") +
      ")";
    front.push({ clipPath: clip });
    // The opposite side of the paper is mirrored across the spine, then
    // reflected about the crease. The two reflections give a rotation.
    const transform =
      "translate(" +
      dir * (x - 2 * width) +
      "px," +
      -y +
      "px) rotate(" +
      -2 * dir * angle +
      "rad)";
    const folded =
      "polygon(" +
      [
        point(width - top, 0),
        point(width, 0),
        point(width, height),
        point(width - bottom, height),
      ].join(",") +
      ")";
    reverse.push({
      clipPath: folded,
      transform,
      transformOrigin: edge + "px " + height + "px",
      filter: "brightness(" + (1 - 0.095 * lift) + ")",
    });
    // Light falls off across the folded paper, perpendicular to its crease.
    // Project the free edge into this rotating coordinate system.
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const H = height + width;
    const corner = bottom * c - height * s;
    const tip = corner < 0 ? H - bottom / s : H - height / c;
    const far = corner < 0 ? tip : H - bottom * s - height * c;
    light.push({
      transformOrigin: "0px 0px",
      transform:
        "translate(" +
        (originX + dir * bottom) +
        "px," +
        (originY + height) +
        "px) scaleX(" +
        dir +
        ") rotate(" +
        -angle +
        "rad) translateY(" +
        -H +
        "px)",
      clipPath:
        "polygon(0px " +
        H +
        "px," +
        bottom * c +
        "px " +
        (H - bottom * s) +
        "px," +
        Math.max(0, corner) +
        "px " +
        far +
        "px,0px " +
        tip +
        "px)",
      opacity: Math.min(1, lift * 4),
    });
    shade.push({
      filter:
        "drop-shadow(" +
        -dir * 12 * lift +
        "px " +
        10 * lift +
        "px " +
        18 * lift +
        "px rgba(36,24,9," +
        0.48 * lift +
        "))",
    });
  }
  return { front, reverse, shade, light };
}
export function turnPage(back, render, playSound) {
  cancelTurn();
  const root = document.documentElement;
  const left = document.getElementById("left").getBoundingClientRect();
  const right = document.getElementById("right").getBoundingClientRect();
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.hidden
  ) {
    render();
    return;
  }
  const stacked = Math.abs(left.left - right.left) < 1;
  const bounds = stacked
    ? document.querySelector("main").getBoundingClientRect()
    : left;
  const w = bounds.width,
    h = bounds.height;
  crease.style.width = w + "px";
  crease.style.height = h + w + "px";
  root.dataset.turn = stacked ? "stack" : back ? "back" : "forward";
  const transition = document.startViewTransition(render);
  running = transition;
  transition.ready.then(
    () => {
      if (transition !== running) return;
      const animate = (pseudoElement, keyframes) =>
        effects.add(
          root.animate(keyframes, { pseudoElement, duration, fill: "both" }),
        );
      const { front, reverse, shade, light } = frames(
        w,
        h,
        back,
        back ? right.right : bounds.left,
        bounds.top,
      );
      if (stacked) {
        // A single narrow leaf turns out of the viewport, showing its paper back.
        animate("::view-transition-old(spread)", front);
        animate(
          "::view-transition-group(crease)",
          light.map(({ transform, transformOrigin, opacity }, i) => ({
            transform,
            transformOrigin,
            opacity,
            filter: shade[i].filter,
          })),
        );
        animate(
          "::view-transition-image-pair(crease)",
          light.map(({ clipPath }) => ({ clipPath })),
        );
      } else {
        animate("::view-transition-group(crease)", light);
        animate("::view-transition-old(outgoing)", front);
        animate("::view-transition-new(incoming)", reverse);
        animate("::view-transition-image-pair(incoming)", shade);
      }
      playSound();
    },
    () => {},
  );
  transition.finished.finally(() => {
    if (running === transition) {
      clearEffects();
      running = null;
      delete root.dataset.turn;
    }
  });
}
