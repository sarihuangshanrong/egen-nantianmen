"use strict";

// Local coordinates: x points toward the nose, y spans the wings, z is up.
// The airframe and its formation are decoration, independent of replay data.
function airframe() {
  const panels = [];
  const panel = (color, ...vertices) => panels.push({ color, vertices });
  const nose = [.68, 0, .008], spine = [-.14, 0, .128];
  for (const s of [-1, 1]) {
    const point = (x, y, z) => [x, y * s, z];
    const leading = point(.26, .06, .035);
    const elbow = point(-.09, .31, .011);
    const wingtip = point(-.48, .49, -.04);
    const trailing = point(-.34, .22, -.006);
    const root = point(-.38, .055, -.008);

    // Swept wings, leading-edge spars, split tips and navigation strips.
    panel("#193254", leading, elbow, wingtip, trailing, root);
    panel(s > 0 ? "#7195bd" : "#527395", leading, elbow, trailing, point(.03, .09, .032));
    panel("#abcde6", leading, point(-.08, .32, .015), point(-.17, .31, .018));
    panel("#244d85", elbow, point(-.35, .44, -.018), point(-.19, .29, .02));
    panel("#459fff", point(-.14, .305, .022), point(-.42, .45, .002), point(-.2, .294, .025));
    panel("#8aaecd", point(-.14, .31, .02), wingtip, point(-.39, .335, .055));
    panel("#aeedff", point(-.26, .385, .022), wingtip, point(-.39, .405, .02));

    const intake = point(.13, .115, .048);
    const nozzle = point(-.45, .14, .045);
    panel("#15294e", intake, point(-.45, .203, -.021), point(-.45, .075, -.01));
    panel("#4d709c", intake, nozzle, point(-.45, .203, -.021));
    panel("#80aedc", intake, nozzle, point(-.45, .095, .035));
    panel("#53ebff", point(-.04, .139, .055), point(-.4, .155, .057), point(-.26, .14, .061));
    panel("#2559a3", point(-.12, .122, .066), point(-.42, .162, .062), point(-.45, .22, .23));
    panel("#a8dcff", point(-.12, .122, .066), point(-.45, .22, .23), point(-.38, .20, .213));

    // Faceted silver hull and the tinted canopy above the spine.
    const shoulder = point(.12, .104, .043);
    const aft = point(-.39, .087, .056);
    panel("#344f6c", nose, shoulder, point(-.39, .09, -.045), point(.1, .121, -.045));
    panel(s > 0 ? "#9dc5e7" : "#d6efff", nose, shoulder, spine);
    panel(s > 0 ? "#537da5" : "#738fb5", shoulder, spine, aft);
    panel("#234265", spine, aft, [-.44, 0, .076]);
    panel("#90eaff", nose, point(.25, .067, .053), point(.07, .096, .06));
  }
  return panels;
}

const patrolMesh = airframe();

function drawCraft(ctx, x, y, size, heading, bank, facing, time) {
  const ca = Math.cos(bank), sa = Math.sin(bank);
  const pitch = .32 + .045 * Math.cos(time * .7);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  function project([a, b, c]) {
    const height = b * sa + c * ca;
    const depth = height * cp - a * sp;
    const zoom = size / (1 - depth / 4);
    return [(a * cp + height * sp) * zoom, (b * ca - c * sa) * zoom, depth];
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(heading);
  for (const sign of [-1, 1]) {
    const [ex, ey] = project([-.45, sign * .14, .026]);
    const reach = size * (.88 + .08 * Math.sin(3 * time + sign));
    ctx.save();
    ctx.translate(ex, ey);
    const plume = ctx.createLinearGradient(-reach, 0, 0, 0);
    plume.addColorStop(0, "#278bff00");
    plume.addColorStop(.6, "#167fffc4");
    plume.addColorStop(.925, "#40eeff");
    plume.addColorStop(1, "#efffff");
    ctx.fillStyle = plume;
    ctx.shadowColor = "#1c95ff";
    ctx.shadowBlur = size * .085;
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.lineTo(0, -size * .032);
    ctx.lineTo(0, size * .032);
    ctx.fill();
    ctx.fillRect(-reach, -.5, reach, 1);
    ctx.restore();
  }

  // Paint back-to-front at the current bank angle.
  const faces = patrolMesh.map(({ color, vertices }) => {
    const points = vertices.map(project);
    const depth = points.reduce((sum, p) => sum + p[2], 0) / points.length;
    return { color, points, depth };
  }).sort((a, b) => a.depth - b.depth);
  function polygon(color, points) {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#9cdeff70";
    ctx.lineWidth = .5;
    ctx.stroke();
  }
  for (const { color, points } of faces) polygon(color, points);
  // Painted surfaces sit on top of the wings and follow their projection.
  const trim = (color, ...vertices) => polygon(color, vertices.map(project));
  for (const sign of [-1, 1]) {
    const p = (x, y, z) => [x, sign * y, z];
    trim("#0e2647", p(.035, .18, .045), p(-.095, .29, .03), p(-.352, .379, .018), p(-.21, .201, .03));
    trim("#2c70c5", p(.02, .19, .048), p(-.096, .277, .033), p(-.24, .312, .035));
    trim("#68ecff", p(-.12, .285, .04), p(-.35, .376, .021), p(-.235, .311, .03));
    trim("#193969", p(-.063, .106, .09), p(-.385, .185, .071), p(-.42, .114, .063));
    for (let j = 0; j < 3; j++) {
      const a = -.18 - .052 * j;
      trim("#a3d4ff", p(a, .112, .095), p(a - .034, .143, .089), p(a - .022, .113, .094));
    }
    trim(sign > 0 ? "#225992" : "#508bc3", [.44, 0, .063], p(.13, .082, .109), [-.105, 0, .141]);
    trim(sign > 0 ? "#0e427c" : "#6dd6ff", [.407, 0, .073], p(.115, .06, .119), [.109, 0, .18]);
    trim("#092440", [.109, 0, .18], p(.115, .06, .119), [-.09, 0, .142]);
    trim("#bcfaff", [.407, 0, .073], [.109, 0, .18], p(.165, .015, .169));
  }
  ctx.shadowColor = "#15daff";
  ctx.shadowBlur = size * .066;
  for (const sign of [-1, 1]) {
    const [ex, ey] = project([-.45, sign * .14, .026]);
    ctx.fillStyle = "#35d7ff";
    ctx.beginPath();
    ctx.ellipse(ex, ey, size * .022, size * .047, bank * .25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ebffff";
    ctx.fillRect(ex - size * .027, ey - 1, size * .046, 2);
  }
  ctx.restore();
}

function createPatrol(canvas) {
  const ctx = canvas.getContext("2d");
  let width = 0, height = 0, nodeCount = 0;
  let paused = true, visible = true, frame = 0, last = 0, clock = 0;

  function paint() {
    ctx.clearRect(0, 0, width, height);
    const drift = Math.sin(clock * .51);
    const bank = .81 + .17 * Math.sin(clock * .69);
    if (width < 600 || nodeCount > 4) {
      const size = Math.min(width * .16, height * .16, 95);
      drawCraft(ctx, width * .5 + 10 * drift, height * .155, size, -.19 + drift * .08, bank, 1, clock);
      return;
    }
    const size = Math.min(width * .113, height * .26, 192);
    const lift = Math.cos(clock * .6) * size * .07;
    // Sparse layouts place a node near mid-height; fly below its label.
    const left = nodeCount < 3 ? .73 : .605;
    const right = nodeCount < 4 ? .69 : .55;
    drawCraft(ctx, width * .105 + size * .09 * drift, height * left + lift, size, -.44 + drift * .06, bank, 1, clock);
    drawCraft(ctx, width * .9 - size * .08 * drift, height * right - lift, size * .77, -.34 - drift * .08, .68 - drift * .22, -1, clock);
    if (nodeCount === 4) drawCraft(ctx, width * .937 - size * .035 * drift, height * .727 - lift, size * .38, -.34, bank, -1, clock);
  }

  function tick(now) {
    if (now - last >= 1000 / 30) {
      if (last) clock += Math.min(.1, (now - last) / 1000);
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    const running = ctx && width && visible && !document.hidden && !paused;
    if (running && !frame) frame = requestAnimationFrame(tick);
    if (!running && frame) {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
  }
  document.addEventListener("visibilitychange", refresh);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  return {
    resize(w, h, count) {
      if (!ctx) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const key = [w, h, count, ratio].join("-");
      if (key === canvas.dataset.size) return;
      width = w;
      height = h;
      nodeCount = count;
      canvas.dataset.size = key;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.scale(ratio, ratio);
      paint();
      refresh();
    },
    pause(value) {
      paused = value;
      refresh();
    }
  };
}
