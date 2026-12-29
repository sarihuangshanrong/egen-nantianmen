"use strict";

// The backdrop is decorative. Only named buttons and their counts represent
// observations. Draw the star field once per size, never once per frame.
function drawSky(canvas, width, height, cx, cy, radius) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  const tau = Math.PI * 2;
  let seed = 953;
  function random() {
    seed = seed * 48271 % 2147483647;
    return seed / 2147483647;
  }
  function glow(x, y, r, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function arc(r, color, a = 0, b = tau, weight = 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, a, b);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  function star(x, y, size, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#cce8ff";
    ctx.fillRect(x, y, size, size);
    if (size > 1.6) {
      glow(x, y, size * 6, "#428cffbb");
      ctx.fillRect(x - size * 2, y, size * 5, .65);
      ctx.fillRect(x, y - size * 2, .65, size * 5);
    }
  }

  ctx.fillStyle = "#060e1d";
  ctx.fillRect(0, 0, width, height);
  glow(cx, cy, radius * 3.1, "#123668");
  glow(cx - radius * .8, cy + radius * .3, radius * 2.4, "#02566981");
  glow(cx + radius * 1.25, cy - radius * .1, radius * 2.35, "#38298974");
  for (let i = 0; i < width * height / 176; i++) {
    star(random() * width, random() * height, .35 + random() ** 8 * 1.6, .14 + random() * .74);
  }
  for (let i = 0; i < 1200; i++) {
    const angle = random() * tau;
    const r = radius * (1 + random() ** 2 * .95);
    star(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, .3 + random(), random() * .65);
  }
  ctx.globalAlpha = 1;

  // A low planetary horizon sits beneath the nodes, separate from the
  // channel links. Its mesh is constant regardless of the report's values.
  const orbit = width * 1.7;
  const surface = height * .875;
  ctx.save();
  ctx.translate(cx, surface + orbit);
  const edge = ctx.createRadialGradient(0, 0, orbit - 70, 0, 0, orbit + 52);
  for (const [pos, color] of [
    [0, "#050d1b"], [.42, "#0a2040"], [.54, "#134e88"], [.565, "#3788ca"],
    [.573, "#a5eeff"], [.582, "#2588e89c"], [.67, "#0d65bc45"], [1, "#1749a100"]
  ]) edge.addColorStop(pos, color);
  ctx.fillStyle = edge;
  ctx.fillRect(-width / 2, -orbit - 53, width, height - surface + 53);
  ctx.strokeStyle = "#7cd0ff40";
  ctx.lineWidth = .65;
  for (let a = 0; a < 8; a++) {
    ctx.beginPath();
    ctx.arc(0, 0, orbit - a ** 2 * 1.9 - 1, -1.9, -1.24);
    ctx.stroke();
  }
  for (let i = -24; i <= 24; i++) {
    const a = i * .012;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * orbit, -Math.cos(a) * orbit);
    ctx.lineTo(Math.sin(a * 2) * orbit, -Math.cos(a) * orbit + 150);
    ctx.stroke();
  }
  for (let i = 0; i < 1200; i++) {
    const a = random() * .57 - .285;
    const dist = orbit - random() ** 2 * 80;
    star(Math.sin(a) * dist, -Math.cos(a) * dist, .4 + random(), .1 + random() * .55);
  }
  ctx.restore();

  // Concentric dials and inclined orbital planes frame the gate.
  glow(cx, cy, radius * 1.25, "#076ebf88");
  arc(radius * 1.5, "#85b8fa16");
  arc(radius * 1.14, "#9bdeff2c");
  arc(radius * 1.04, "#7dbbfa46");
  arc(radius * .89, "#73dfff5c");
  ctx.setLineDash([1, 5]);
  arc(radius * .82, "#82e7ff90");
  ctx.setLineDash([]);
  for (let i = 0; i < 120; i++) {
    const a = tau * i / 120;
    const r = radius * 1.08;
    const length = i % 5 ? 2.4 : 6;
    ctx.beginPath();
    ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    ctx.lineTo(cx + (r + length) * Math.cos(a), cy + (r + length) * Math.sin(a));
    ctx.strokeStyle = i % 5 ? "#7fcfff62" : "#b6f2ffa6";
    ctx.stroke();
  }
  for (const a of [.25, 1.9, 3.38, 5.03]) {
    arc(radius * 1.04, "#68eaffaa", a, a + .61, 1.5);
    arc(radius * .89, "#86cdff99", a + .5, a + .76, 2);
  }
  for (const [tilt, scale, color] of [[-.21, 2.24, "#53d9fd6e"], [.26, 1.94, "#9c9dff5c"]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * scale, radius * .67, tilt, 0, tau);
    ctx.lineWidth = .95;
    ctx.strokeStyle = color;
    ctx.stroke();
    for (const a of [.31, 1.09, 3.74, 5.48]) {
      const x = Math.cos(a) * radius * scale;
      const y = Math.sin(a) * radius * .67;
      star(cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt), 2, .95);
    }
  }
}

function svgTag(name, attrs) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function icon(name) {
  const symbol = svgTag("svg", { class: "icon", "aria-hidden": true });
  symbol.append(svgTag("use", { href: "#i-" + name }));
  return symbol;
}

// Slot coordinates are fractions of the available scene. Each channel takes
// one slot; the same key is used by its orbit marker, row icon and filter.
const slots = {
  1: [[.2, .5]],
  2: [[.2, .5], [.8, .5]],
  3: [[.2, .34], [.8, .5], [.23, .69]],
  4: [[.205, .335], [.795, .335], [.245, .68], [.755, .68]],
  5: [[.185, .295], [.815, .34], [.185, .72], [.815, .68], [.13, .505]],
  6: [[.185, .295], [.815, .295], [.185, .72], [.815, .72], [.13, .505], [.87, .505]]
};

function arrangeScene() {
  const scene = byId("scene");
  const width = scene.clientWidth, height = scene.clientHeight;
  if (!width || !height) return;
  const cx = width * .5, cy = height * .515;
  const radius = Math.min(width * .2, height * .305);
  const canvas = byId("stars");
  const size = [width, height, window.devicePixelRatio].join("-");
  if (canvas.dataset.size !== size) {
    drawSky(canvas, width, height, cx, cy, radius);
    canvas.dataset.size = size;
  }
  scene.style.setProperty("--radius", radius + "px");
  const routes = byId("routes");
  routes.replaceChildren();
  const nodes = byId("nodes").children;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const [u, v] = slots[nodes.length][i];
    const x = u * width, y = v * height;
    node.style.left = x + "px";
    node.style.top = y + "px";
    const length = Math.hypot(x - cx, y - cy);
    const ratio = radius * .89 / length;
    const endX = cx + (x - cx) * ratio, endY = cy + (y - cy) * ratio;
    const mid = (x + endX) / 2;
    const d = "M" + x + " " + y + " C" + mid + " " + y + " " + mid + " " + endY + " " + endX + " " + endY;
    const path = svgTag("g", { "data-kind": node.dataset.kind });
    path.append(svgTag("path", { d }), svgTag("path", { d, class: "spark", pathLength: 100 }),
      svgTag("circle", { cx: endX, cy: endY, r: 2.7 }));
    routes.append(path);
  }
  syncNodes();
}
