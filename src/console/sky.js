"use strict";

// Soft, multiscale dust clouds are rasterized at most once per canvas size.
// A seeded lattice keeps the same sky when the user changes event or language.
function nebula(ctx, width, height, random) {
  const layer = document.createElement("canvas");
  const scale = Math.min(1, 960 / width, 560 / height);
  const w = layer.width = Math.ceil(width * scale);
  const h = layer.height = Math.ceil(height * scale);
  const raster = layer.getContext("2d");
  const image = raster.createImageData(w, h);
  const field = Float32Array.from({ length: 65536 }, random);
  const sample = (x, y) => field[(x & 255) + (y & 255) * 256];
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = x - ix, v = y - iy;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (sample(ix, iy) * (1 - a) + sample(ix + 1, iy) * a) * (1 - b)
      + (sample(ix, iy + 1) * (1 - a) + sample(ix + 1, iy + 1) * a) * b;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const px = u * 7, py = v * 4;
      const warp = noise(px * .82 + 15, py + 21) - .5;
      const lane = v - .59 + u * .63 + warp * .37;
      const cloud = Math.exp(-20 * lane * lane) + .48 * Math.exp(-25 * (lane - .55) ** 2);
      if (cloud < .005) continue;
      let grain = 0, power = .44;
      for (let f = 1; f <= 64; f *= 2) {
        grain += power * noise((px + warp * .75) * f, (py + warp) * f);
        power *= .58;
      }
      const dust = .4 + .6 * Math.abs(Math.sin(lane * 10 + grain * 5));
      const light = cloud * Math.max(0, grain - .22) ** 2 * dust * (1.1 + random() * .35);
      const violet = Math.min(1, Math.max(0, (u - .44) * 3.3));
      const i = 4 * (y * w + x);
      image.data[i] = (64 + 168 * violet) * light;
      image.data[i + 1] = (217 - 96 * violet) * light;
      image.data[i + 2] = light * 424;
      image.data[i + 3] = 255;
    }
  }
  raster.putImageData(image, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.drawImage(layer, 0, 0, width, height);
  ctx.restore();
}

function drawMoon(ctx, x, y, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.32);
  ctx.scale(radius, radius);
  const sphere = ctx.createRadialGradient(-.46, .49, .18, -.21, .23, 1.32);
  for (const [stop, tint] of [[0, "#070f20"], [.68, "#0b1a32"], [.83, "#1f4772"], [.94, "#5a9ada"], [1, "#d1f6ff"]]) {
    sphere.addColorStop(stop, tint);
  }
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.shadowColor = "#3f9cff";
  ctx.shadowBlur = radius * .78;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#79baff88";
  ctx.lineWidth = .025;
  ctx.stroke();
  for (const r of [1.48, 1.63, 1.72]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * .17, 0, -.82, Math.PI + .82);
    ctx.strokeStyle = r === 1.63 ? "#7db5f58a" : "#71c7ff66";
    ctx.lineWidth = r === 1.63 ? .062 : .025;
    ctx.stroke();
  }
  ctx.restore();
}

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
  nebula(ctx, width, height, random);
  for (let i = 0; i < width * height / 110; i++) {
    star(random() * width, random() * height, .35 + random() ** 16 * 1.64, .14 + random() * .74);
  }
  for (let i = 0; i < width * 3; i++) {
    const u = random();
    const lane = .57 - .63 * u + .075 * Math.sin(13 * u);
    const scatter = (random() + random() + random() - 1.5) * .165;
    star(u * width, (lane + scatter) * height, .4 + random() ** 3, .13 + random() * .62);
  }
  ctx.globalAlpha = 1;
  if (width > 780) drawMoon(ctx, Math.max(268, width * .31), height * .17, Math.min(width * .027, height * .06));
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
  glow(cx, surface, radius * .58, "#50adff52");
  for (let i = 0; i < width / 11; i++) {
    const x = (random() - .5) * width * .97;
    const y = surface + orbit - Math.sqrt(orbit ** 2 - x ** 2) + random() ** 2 * height * .13;
    glow(x + cx, y, 5, "#ffa26428");
    for (let k = 0; k < 15; k++) {
      ctx.fillStyle = random() > .4 ? "#ffdea295" : "#b3e5ff9e";
      ctx.fillRect(x + cx + (random() - .5) * 16, y + (random() - .5) * 4, random() * 1.3, .85);
    }
  }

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

// A drill illustrates a particular denied proposal. Other events on the
// same channel, including unverified logs, retain their own decisions.
function drillState({ denials }, index) {
  return { visible: denials.length > 0, active: denials.includes(index) ? index : null };
}

function warningLayer(x, y, angle, radius) {
  const size = Math.min(1, radius / 125);
  const marker = svgTag("g", { class: "warning", transform: "translate(" + x + " " + y +
    ") rotate(" + angle * 180 / Math.PI + ") scale(" + size + ")" });
  marker.append(
    svgTag("path", { d: "M-9 -45 Q9 0 -9 45", class: "rim" }),
    svgTag("circle", { r: 19, class: "wave" }),
    svgTag("circle", { r: 10, class: "lock" }),
    svgTag("path", { d: "M-15 0h8M7 0h8M0-15v8M0 7v8", class: "cross" }),
    svgTag("circle", { r: 3.6, class: "point" })
  );
  return marker;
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
  // Ignore collapsed and transient sizes during a view or viewport change.
  // The horizon needs enough room for its 70 px inner gradient.
  if (width < 72 || height < 72) return;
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
  patrol.resize(width, height, nodes.length);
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
    path.append(svgTag("path", { d, class: "link" }), svgTag("path", { d, class: "spark", pathLength: 100 }),
      svgTag("circle", { cx: endX, cy: endY, r: 2.7 }),
      warningLayer(endX, endY, Math.atan2(y - cy, x - cx), radius));
    routes.append(path);
  }
  syncNodes();
}
