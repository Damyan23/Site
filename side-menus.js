// ════════════════════════════════════════════════════════════════
//  SIDE MENUS  —  one small drawn scene per project
//  Picked by `nav` in projects-data.js, used by buildSideNav() on both
//  pages. Each entry gets an empty <svg> and the number of rows, draws
//  its scene, and returns update(pos). `pos` is where you are in the
//  page as a float: 2.5 = halfway between the 3rd and 4th section.
//  Small reactions (flames, blinking, slashes) are CSS, the .sm- classes.
// ════════════════════════════════════════════════════════════════
const SIDE_MENUS = (() => {
  const W = 78, RH = 36;                       // scene width, height of a row
  const Y = (i) => RH / 2 + i * RH;            // centre of row i
  const INK = '#d5dde3', DIM = '#6d7c87', FAINT = '#34414b', BG = '#090C10', PANEL = '#17212a';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── drawing helpers ──────────────────────────────────────────
  let seed = 1;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f = (n) => n.toFixed(1);

  function el(name, attrs, parent) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const g = (parent, attrs) => el('g', attrs || {}, parent);

  // a slightly shaky line through pts, like it was drawn by hand
  function shaky(pts, o) {
    const { amp = .7, step = 11, closed = false } = o || {};
    const p = [], n = pts.length, segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, m = Math.max(1, Math.round(L / step));
      for (let j = 0; j < m; j++) {
        const t = j / m, a = rnd(-amp, amp) * (j ? 1 : .5);
        p.push([x0 + (x1 - x0) * t - (y1 - y0) / L * a, y0 + (y1 - y0) * t + (x1 - x0) / L * a]);
      }
    }
    p.push(closed ? [p[0][0] + rnd(-1, 1), p[0][1] + rnd(-1, 1)] : pts[n - 1]);
    return p;
  }
  function curve(p, q = .12) {
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], e = p[Math.min(i + 2, p.length - 1)];
      d += `C${f(b[0] + (c[0] - a[0]) * q)} ${f(b[1] + (c[1] - a[1]) * q)} ${f(c[0] - (e[0] - b[0]) * q)} ${f(c[1] - (e[1] - b[1]) * q)} ${f(c[0])} ${f(c[1])}`;
    }
    return d;
  }
  // line(parent, points, {c: colour, w: width, fill, closed, amp, step, ...svg attributes})
  function line(parent, pts, o = {}) {
    const { c = INK, w = 1.7, fill = 'none', closed, amp, step, ...rest } = o;
    return el('path', { d: curve(shaky(pts, { amp, step, closed })), fill, stroke: c, 'stroke-width': w,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...rest }, parent);
  }
  const ring = (cx, cy, r, n = 9, sq = 1) => Array.from({ length: n }, (_, i) =>
    [cx + Math.cos(i / n * 6.283) * r, cy + Math.sin(i / n * 6.283) * r * sq]);
  const blob = (p, cx, cy, r, o) => line(p, ring(cx, cy, r, (o && o.n) || 8), { closed: true, amp: r * .08, step: 5, ...o });
  const at = (e, x, y, rot = 0, s = 1) => e.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${s})`);
  const show = (e, on) => { e.style.opacity = on ? 1 : 0; };

  // a path you can ask "where am I after s pixels"
  function track(pts) {
    const S = [0];
    for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = S[S.length - 1];
    const get = (s) => {
      s = clamp(s, 0, total);
      let i = 1; while (i < S.length - 1 && S[i] < s) i++;
      const t = (s - S[i - 1]) / ((S[i] - S[i - 1]) || 1), a = pts[i - 1], b = pts[i];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.296 };
    };
    // distance along the path when it first reaches height y
    const atY = (y) => { for (let s = 0; s <= total; s += 1) if (get(s).y >= y - .01) return s; return total; };
    return { pts, total, get, atY };
  }
  // smooth path that passes x(i) at every row
  function winding(n, x) {
    const pts = [];
    for (let y = Y(0); y <= Y(n - 1) + .1; y += 4) pts.push([x((y - RH / 2) / RH), y]);
    return track(pts);
  }
  // section position -> distance along a track, so the thing that moves is
  // always next to the label you are at
  const rows = (t, n) => {
    const s = Array.from({ length: n }, (_, i) => t.atY(Y(i)));
    return (pos) => { const i = clamp(Math.floor(pos), 0, n - 1), j = Math.min(i + 1, n - 1); return s[i] + (s[j] - s[i]) * (pos - i); };
  };

  // ── Factory Game: a whole line. Miner on top, belt, smelter in the
  //    middle, crate at the bottom. Scrolling runs the machines. ─────
  function conveyor(svg, n) {
    const xs = (i) => (Math.floor((i + 1) / 2) % 2 ? 56 : 21);
    const pts = [];
    for (let i = 0; i < n; i++) {
      pts.push([xs(i), Y(i)]);
      if (i < n - 1 && xs(i) !== xs(i + 1)) pts.push([xs(i), Y(i) + 18], [xs(i + 1), Y(i) + 18]);
    }
    const t = track(pts), sAt = rows(t, n), m = clamp(Math.floor(n / 2), 1, n - 2);
    const d = curve(shaky(pts, { amp: .5, step: 14 }), .04);
    const belt = (c, w, extra) => el('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', ...extra }, svg);
    belt('#8593a0', 20); belt('#12181d', 16.6);
    const rungs = belt('#3a4853', 16.6, { 'stroke-dasharray': '1.8 8.2' });

    const items = g(svg), GAP = 27, sSmelt = t.atY(Y(m));
    const pool = Array.from({ length: Math.ceil(t.total / GAP) + 1 }, () => {
      const it = g(items), r = rnd(5.4, 6.8);
      it.ore = blob(it, 0, 0, r, { c: '#e0a184', fill: '#a5674b', n: 7 });
      it.ingot = g(it);
      line(it.ingot, [[-7, 4.5], [-4.5, -4], [4.5, -4], [7, 4.5]], { closed: true, c: '#eef3f6', fill: '#97a5af', amp: .3 });
      line(it.ingot, [[-4.5, -.6], [4.8, -.8]], { c: '#eef3f6', w: 1.2, amp: .2 });
      return it;
    });

    // miner
    const mx = xs(0);
    line(svg, [[mx - 20, 6], [mx - 8, -1], [mx + 14, 1], [mx + 21, 14], [mx + 17, 30], [mx - 4, 36], [mx - 19, 28]], { closed: true, c: '#9a6248', fill: '#33241e', amp: 1.2 });
    blob(svg, mx - 15, 27, 3, { c: '#c98566', fill: '#8c573f', n: 6 }); blob(svg, mx + 16, 7, 2.6, { c: '#c98566', fill: '#8c573f', n: 6 });
    line(svg, [[mx - 13, 5], [mx + 13, 4], [mx + 13, 31], [mx - 13, 31]], { closed: true, fill: '#1d2a33', w: 2 });
    const drill = g(svg);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094, q = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r];
      line(drill, [q(1.5, -.6), q(9, -.2), q(9.6, .25), q(1.8, .8)], { closed: true, c: '#8fc4dc', fill: '#3f7690', w: 1.3, amp: .3 });
    }
    blob(drill, 0, 0, 1.8, { fill: INK, n: 6 });

    // smelter
    const sx = xs(m), sy = Y(m), glow = blob(svg, sx, sy, 21, { c: 'none', fill: '#e08a4a', style: 'opacity:0;transition:opacity .3s;filter:blur(5px)' });
    line(svg, [[sx + 7, sy - 15], [sx + 7, sy - 22], [sx + 12, sy - 22], [sx + 12, sy - 15]], { fill: '#1d2a33', w: 1.6, amp: .3 });
    line(svg, [[sx - 16, sy - 15], [sx + 16, sy - 14], [sx + 16, sy + 14], [sx - 15, sy + 15]], { closed: true, fill: '#1d2a33', w: 2 });
    line(svg, [[sx - 9, sy + 10], [sx - 9, sy - 3], [sx - 4, sy - 9], [sx + 5, sy - 9], [sx + 10, sy - 3], [sx + 10, sy + 10]], { closed: true, fill: '#0e1317', w: 1.4, amp: .4 });
    const fire = g(svg, { class: 'sm-flame' });
    line(fire, [[-7, 9], [-5, 1], [-2, 4], [1, -6], [4, 3], [6, 0], [8, 9]], { closed: true, c: '#e08a4a', fill: '#b4592a', w: 1.3, amp: .4 });
    line(fire, [[-2, 9], [0, 3], [2, 5], [4, 9]], { closed: true, c: '#f4c27a', fill: '#e9a552', w: 1, amp: .2 });
    at(fire, sx, sy);
    const smoke = [0, 1, 2].map((k) => blob(svg, sx + 10 + k * 2, sy - 27 - k * 6, 2.4 + k, { c: DIM, w: 1.2, style: 'opacity:0;transition:opacity .4s' }));

    // crate that fills up
    const cx = xs(n - 1), cy = Y(n - 1), pile = g(svg);
    const stack = [[-6, 6], [6, 6], [0, -1]].map(([x, y]) => {
      const p = g(pile, { style: 'opacity:0;transition:opacity .25s' });
      line(p, [[-6, 3.5], [-4, -3], [4, -3], [6, 3.5]], { closed: true, c: '#eef3f6', fill: '#97a5af', w: 1.4, amp: .2 });
      at(p, cx + x, cy + y); return p;
    });
    line(svg, [[cx - 17, cy - 1], [cx - 14, cy + 15], [cx + 14, cy + 15], [cx + 17, cy - 1]], { c: '#c9a27a', w: 2, fill: 'none' });
    line(svg, [[cx - 15, cy + 8], [cx + 15, cy + 8]], { c: '#c9a27a', w: 1.5 });

    const end = t.total - 4;
    return (pos) => {
      const lead = sAt(pos);
      rungs.setAttribute('stroke-dashoffset', f(-lead));
      at(drill, mx, 18, lead * 5);
      let near = false;
      pool.forEach((it, k) => {
        const s = lead - k * GAP, on = s > 8 && s < end;
        show(it, on); if (!on) return;
        const p = t.get(s), done = s > sSmelt;
        at(it, p.x, p.y); show(it.ore, !done); show(it.ingot, done);
        if (Math.abs(s - sSmelt) < 14) near = true;
      });
      glow.style.opacity = near ? .45 : 0;
      smoke.forEach((b, k) => { b.style.opacity = lead > sSmelt - 10 ? .8 - k * .2 : 0; });
      stack.forEach((p, k) => { p.style.opacity = pos > n - 1.7 + k * .28 ? 1 : 0; });
    };
  }

  // ── The Hunt: the roguelike board. One route through it, with the
  //    stops you did not take fading out. Fights get slashed, shrines
  //    light up, events flip over, and the boss wakes up at the end. ─
  function map(svg, n) {
    const RED = '#d0604f', TEAL = '#8fc4dc', lane = [39, 25, 45, 59, 42, 22, 37, 57, 46, 25, 40, 56, 30, 48];
    const X = (i) => (i === n - 1 ? 39 : lane[i % lane.length]);
    const pts = [];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 9; k++) {
      const u = k / 9, e = (1 - Math.cos(u * Math.PI)) / 2;
      pts.push([X(i) + (X(i + 1) - X(i)) * e, Y(i) + u * RH]);
    }
    pts.push([X(n - 1), Y(n - 1)]);
    const t = track(pts), sAt = rows(t, n);

    // the light you carry
    const grad = el('radialGradient', { id: 'sm-lamp' }, el('defs', {}, svg));
    [[0, .34], [.55, .14], [1, 0]].forEach(([o, a]) => el('stop', { offset: o, 'stop-color': '#e0a15a', 'stop-opacity': a }, grad));
    const light = g(svg); el('circle', { r: 31, fill: 'url(#sm-lamp)', class: 'sm-light' }, light);

    // stops on the board you walk past
    const DASH = { w: 1.4, 'stroke-dasharray': '3 4', amp: 1 }, side = [];
    for (let i = 1; i < n - 1; i++) side[i] = X(i) > 39 ? X(i) - rnd(27, 34) : X(i) + rnd(27, 34);
    const other = [];
    for (let i = 1; i < n - 1; i++) {
      const p = g(svg, { style: 'transition:opacity .5s' }), x = side[i], y = Y(i);
      line(p, [[X(i - 1), Y(i - 1) + 9], [x, y - 7]], { ...DASH, c: '#4a5762' });
      if (i < n - 2 && i % 2) line(p, [[x, y + 7], [side[i + 1], Y(i + 1) - 7]], { ...DASH, c: '#4a5762' });
      else line(p, [[x, y + 7], [X(i + 1), Y(i + 1) - 9]], { ...DASH, c: '#4a5762' });
      const c = '#6d7c87';
      [() => { line(p, [[x - 3.5, y - 3.5], [x + 3.5, y + 3.5]], { c }); line(p, [[x + 3.5, y - 3.5], [x - 3.5, y + 3.5]], { c }); },
        () => blob(p, x, y, 3.6, { c, n: 7 }),
        () => line(p, [[x - 3, y - 2], [x, y - 5], [x + 3, y - 2], [x, y + 1], [x, y + 2.5]], { c, amp: .2 })][(i + 1) % 3]();
      other.push([i, p]);
    }

    // the route: dashed ahead of you, inked behind you
    const d = curve(shaky(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1), { amp: .5, step: 14 }));
    el('path', { d, fill: 'none', stroke: '#8593a0', 'stroke-width': 1.6, 'stroke-dasharray': '4 4.5', 'stroke-linecap': 'round' }, svg);
    const ink = el('path', { d, fill: 'none', stroke: RED, 'stroke-width': 2.2, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': '0 200' }, svg);

    // braziers on the edges, lit as you pass
    const fires = [];
    for (let i = 1; i < n - 1; i += 3) {
      const x = [5, 73].sort((a, b) => Math.min(Math.abs(b - X(i)), Math.abs(b - side[i])) - Math.min(Math.abs(a - X(i)), Math.abs(a - side[i])))[0], y = Y(i) + 17;
      const p = g(svg), f1 = g(p, { class: 'sm-torch' }), fl = g(f1, { class: 'sm-flame' });
      line(fl, [[-4, 9], [-4, 4], [-1, 5], [0, -2], [3, 4], [4, 9]], { closed: true, c: '#e08a4a', fill: '#b4592a', w: 1.2, amp: .3 });
      line(fl, [[-1.5, 9], [0, 5], [2, 9]], { closed: true, c: '#f4c27a', fill: '#e9a552', w: 1, amp: .2 });
      at(f1, 0, -11); line(p, [[-5, -2], [-3.5, 3], [3.5, 3], [5, -2]], { closed: true, c: '#8d9aa5', fill: '#1d2a33', w: 1.5, amp: .2 });
      line(p, [[0, 3], [0, 8]], { c: '#8d9aa5', w: 1.5, amp: .1 }); at(p, x, y); fires.push([i, f1]);
    }

    // something watching, gone when you get close
    const eyes = [];
    for (let i = 3; i < n - 1; i += 4) {
      const p = g(svg, { class: 'sm-eyes' }), q = g(p), x = X(i) > 39 ? 6 : 72;
      [-2.6, 2.6].forEach((k) => el('ellipse', { cx: k, cy: 0, rx: 1.5, ry: 1.1, fill: '#e0c25a' }, q)); at(p, x, Y(i) - 4); eyes.push([i, p]);
    }

    // the stops on your route
    const stops = [];
    for (let i = 0; i < n - 1; i++) {
      const kind = i % 3, p = g(svg), s = g(p, { class: 'sm-stop ' + ['sm-fight', 'sm-rest', 'sm-event'][kind] });
      el('circle', { r: 9.5, fill: BG }, s);
      const a = g(s, { class: 'sm-in' });
      if (kind === 0) {
        line(a, [[-4.6, -4.6], [4.6, 4.6]], { w: 2 }); line(a, [[4.6, -4.6], [-4.6, 4.6]], { w: 2 });
        line(s, [[-9, -7], [9, 6]], { c: RED, w: 2.4, pathLength: 1, class: 'sm-slash', amp: .5 }); line(s, [[9, -6], [-8, 8]], { c: RED, w: 2.4, pathLength: 1, class: 'sm-slash', amp: .5 });
      } else if (kind === 1) {
        blob(a, 0, 0, 5.4, { w: 2, n: 8 });
        const f2 = g(a, { class: 'sm-after' }); blob(f2, 0, 0, 5.2, { c: TEAL, fill: '#3f7690', w: 2, n: 8 }); line(f2, [[0, -2.6], [0, 2.6]], { c: '#e2f2fa', w: 1.6, amp: 0 }); line(f2, [[-2.6, 0], [2.6, 0]], { c: '#e2f2fa', w: 1.6, amp: 0 });
      } else {
        const b = g(a, { class: 'sm-before' }); line(b, [[-3.6, -3.4], [-1.4, -6.4], [2.6, -5.8], [3.4, -2.6], [0, .6], [0, 2.6]], { w: 2, amp: .3, step: 5 }); blob(b, 0, 6, .8, { fill: INK, n: 5 });
        const c2 = g(a, { class: 'sm-after' });
        [() => { blob(c2, 0, 0, 5.4, { c: '#f4d48a', fill: '#b98a35', n: 9 }); line(c2, [[0, -2.4], [0, 2.4]], { c: '#f4e3c4', w: 1.6, amp: 0 }); },
          () => { line(c2, [[0, -7], [5, 0], [0, 7], [-5, 0]], { closed: true, c: '#d9b3d6', fill: '#7a4a78', amp: .3 }); line(c2, [[-1.5, 0], [1.5, 0]], { c: '#f0dcee', amp: 0 }); },
          () => { line(c2, [[-2, -6], [-2, -2.5], [-5, 3], [-3, 6], [3, 6], [5, 3], [2, -2.5], [2, -6]], { c: '#a8c98a', fill: '#4d7a3e', amp: .2 }); line(c2, [[-3, -6], [3, -6]], { c: '#c9a27a', w: 2, amp: 0 }); }][Math.floor(i / 3) % 3]();
      }
      at(p, X(i), Y(i)); stops.push(s);
    }

    // boss
    const bp = g(svg), boss = g(bp, { class: 'sm-boss' }); at(bp, X(n - 1), Y(n - 1) - 1);
    el('circle', { r: 14, fill: BG }, boss);
    const jaw = g(boss, { class: 'sm-jaw' });
    line(jaw, [[-5, 6], [-5, 11.5], [5, 11.5], [5, 6]], { fill: PANEL, w: 1.8, amp: .3 }); [-1.7, 1.7].forEach((x) => line(jaw, [[x, 8], [x, 11]], { w: 1.2, amp: 0 }));
    line(boss, [[-10, 1], [-9, -8], [0, -12], [9, -8], [10, 1], [6, 5], [5.5, 8], [-5.5, 8], [-6, 5]], { closed: true, fill: PANEL, w: 2, amp: .5 });
    [-4, 4].forEach((x) => { blob(boss, x, -1, 2.5, { fill: BG, n: 6, w: 1.5 }); el('circle', { cx: x, cy: -1, r: 1.7, fill: '#ff6a52', class: 'sm-red' }, boss); });
    line(boss, [[-.8, 4.4], [0, 2.6], [.8, 4.4]], { w: 1.3, amp: .1 });

    // the ring round the stop you are at, drawn again on every stop
    const ringG = g(svg), mark = line(ringG, ring(0, 0, 13.5, 11, .98).concat([[13, 2], [10, 8]]), { c: RED, w: 2.6, amp: 1.1, step: 8, pathLength: 1, class: 'sm-ring' });
    let was = -1;
    return (pos) => {
      const s = sAt(pos), p = t.get(s), now = clamp(Math.round(pos), 0, n - 1);
      ink.setAttribute('stroke-dasharray', `${f(s / t.total * 100)} 200`);
      at(light, p.x, p.y); at(ringG, p.x, p.y, (pos - now) * 120, now === n - 1 ? 1 + .28 * clamp(1 - (n - 1 - pos) * 2, 0, 1) : 1);
      if (now !== was) {
        if (was !== -1) { mark.classList.remove('redraw'); void mark.getBoundingClientRect(); mark.classList.add('redraw'); }
        was = now;
      }
      stops.forEach((e, i) => { e.classList.toggle('on', pos > i - .3 && pos > .02); e.style.opacity = pos > i + .6 ? .72 : 1; });
      other.forEach(([i, e]) => { e.style.opacity = pos > i + .4 ? .22 : 1; });
      fires.forEach(([i, e]) => e.classList.toggle('on', pos > i - .2));
      eyes.forEach(([i, e]) => e.classList.toggle('on', i - pos > .9 && i - pos < 2.8));
      boss.classList.toggle('on', pos > n - 2.3);
    };
  }

  // ── Castle Siege: a wave walking a winding road, towers that aim at
  //    it and thin it out, the castle at the end. ────────────────────
  function road(svg, n) {
    const X = (i) => 39 + 15 * Math.sin(i * 1.25 + .6), t = winding(n, X), sAt = rows(t, n);
    const d = curve(shaky(t.pts.filter((_, i) => i % 3 === 0 || i === t.pts.length - 1), { amp: .8, step: 16 }));
    const way = (c, w) => el('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }, svg);
    way('#8a7a5f', 23); way('#1c1a16', 19.4);
    for (let s = 12; s < t.total; s += 15) { const p = t.get(s), o = rnd(-6, 6); line(svg, [[p.x + o, p.y], [p.x + o + 2, p.y + 1]], { c: '#5c5242', w: 1.4, amp: 0 }); }
    const tree = (x, y) => { line(svg, [[x, y + 7], [x, y + 2]], { c: '#7d6a4f' }); line(svg, [[x - 5, y + 3], [x, y - 8], [x + 5, y + 3]], { closed: true, c: '#7ea06c', fill: '#2c3f28', amp: .4 }); };
    const side = (i) => (X(i) > 39 ? 10 : 68);
    const towerRows = n > 5 ? [Math.round(n * .28), Math.round(n * .62)] : [1];
    for (let i = 0; i < n - 1; i++) if (!towerRows.includes(i) && i % 2 === 0) tree(side(i), Y(i) + rnd(-6, 6));

    const marks = g(svg);
    const enemy = (big) => {
      const e = g(svg), b = g(e);
      line(b, [[-5, 1], [-7, 9], [7, 9], [5, 1]], { c: '#d98a7c', fill: '#8d3f35', w: 1.4, amp: .3 });
      line(b, [[-5, 0], [-5, -5], [0, -8], [5, -5], [5, 0], [0, 3]], { closed: true, c: '#d98a7c', fill: '#8d3f35', w: 1.4, amp: .3 });
      line(b, [[-5, -5], [-9, -9]], { w: 1.4, amp: .2 }); line(b, [[5, -5], [9, -9]], { w: 1.4, amp: .2 });
      line(b, [[-2.6, -2.4], [-1.8, -2]], { w: 1.6, amp: 0 }); line(b, [[1.8, -2], [2.6, -2.4]], { w: 1.6, amp: 0 });
      e.k = big ? 1.05 : .72; e.style.transition = 'opacity .2s'; return e;
    };
    const wave = [enemy(), enemy(), enemy(true)];           // back to front, drawn in that order
    const towers = towerRows.map((r, k) => {
      const x = side(r), y = Y(r), shot = line(svg, [[0, 0], [1, 0]], { c: '#f4c27a', w: 2, amp: 0 });
      line(svg, [[x - 8, y + 9], [x - 7, y - 5], [x + 7, y - 5], [x + 8, y + 9]], { closed: true, fill: '#2a353e', w: 1.6, amp: .4 });
      line(svg, [[x - 9, y - 5], [x - 9, y - 10], [x - 4, y - 10], [x - 4, y - 7], [x + 3, y - 7], [x + 3, y - 10], [x + 9, y - 10], [x + 9, y - 5]], { fill: '#2a353e', w: 1.6, amp: .2 });
      const gun = g(svg); line(gun, [[0, -1.7], [10, -1.5], [10, 1.5], [0, 1.7]], { closed: true, c: '#8fc4dc', fill: '#24485a', w: 1.3, amp: .1 });
      const sKill = t.atY(y) + 12, pk = t.get(sKill), cross = g(marks, { style: 'opacity:0;transition:opacity .2s' });
      line(cross, [[pk.x - 4, pk.y - 4], [pk.x + 4, pk.y + 4]], { c: '#d0604f', w: 2 }); line(cross, [[pk.x + 4, pk.y - 4], [pk.x - 4, pk.y + 4]], { c: '#d0604f', w: 2 });
      return { x, y: y - 8, gun, shot, sKill, cross, victim: wave[k] };
    });
    const cy = Y(n - 1), cx = X(n - 1);
    line(svg, [[cx - 22, cy + 15], [cx - 21, cy - 8], [cx - 14, cy - 8], [cx - 14, cy - 3], [cx - 7, cy - 3], [cx - 7, cy - 12], [cx + 7, cy - 12], [cx + 7, cy - 3], [cx + 14, cy - 3], [cx + 14, cy - 8], [cx + 21, cy - 8], [cx + 22, cy + 15]], { closed: true, fill: '#2a353e', w: 1.9, amp: .4 });
    line(svg, [[cx - 5, cy + 15], [cx - 5, cy + 4], [cx, cy], [cx + 5, cy + 4], [cx + 5, cy + 15]], { fill: BG, w: 1.5, amp: .2 });
    line(svg, [[cx, cy - 12], [cx, cy - 24]], { w: 1.5, amp: .2 });
    const flag = line(svg, [[cx + 1, cy - 24], [cx + 11, cy - 21], [cx + 1, cy - 17]], { closed: true, c: '#8fc4dc', fill: '#3f7690', w: 1.3, amp: .3 });
    const crack = line(svg, [[cx + 15, cy - 6], [cx + 12, cy - 1], [cx + 16, cy + 3], [cx + 13, cy + 9]], { c: '#d0604f', w: 1.6, style: 'opacity:0;transition:opacity .3s' });
    const GAP = 21, gate = t.total - 14;
    return (pos) => {
      const lead = sAt(pos);
      wave.forEach((e, k) => {
        const s = lead - (2 - k) * GAP, p = t.get(s), tw = towers.find((q) => q.victim === e);
        at(e, p.x + Math.sin(s * .22) * 1.4, p.y - 2 - Math.abs(Math.sin(s * .3)) * 2, Math.sin(s * .3) * 5, e.k);
        show(e, s > 2 && s < gate && !(tw && s > tw.sKill));
      });
      towers.forEach((q, k) => {
        const vs = lead - (2 - k) * GAP, p = t.get(clamp(vs, 0, q.sKill)), a = Math.atan2(p.y - q.y, p.x - q.x);
        at(q.gun, q.x, q.y, a * 57.296);
        const firing = vs > q.sKill - 30 && vs < q.sKill, u = ((vs / 10) % 1 + 1) % 1, L = Math.hypot(p.x - q.x, p.y - q.y);
        show(q.shot, firing);
        const r = 10 + (L - 14) * u; at(q.shot, q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, a * 57.296, 4);
        show(q.cross, vs >= q.sKill);
      });
      const inside = lead > gate; show(crack, inside);
      flag.setAttribute('fill', inside ? '#a33b30' : '#3f7690'); flag.setAttribute('stroke', inside ? '#d98a7c' : '#8fc4dc');
    };
  }

  // ── The Scorch: sand boat tacking over the dunes. Ruins get drawn on
  //    the map when you reach them, and it turns to night halfway. ────
  function dunes(svg, n) {
    const X = (i) => 39 + 21 * Math.cos(i * 2.2), t = winding(n, X), sAt = rows(t, n), SAND = '#d9b98a';
    for (let i = 0; i < n; i++) {
      const y = Y(i) + 15, k = rnd(0, 6);
      line(svg, Array.from({ length: 9 }, (_, j) => [j * 9.5 + 1, y - 4 * Math.sin(j * .8 + k)]), { c: '#5f5038', w: 1.5, amp: .5 });
      if (i % 2) line(svg, [[14, y - 9], [24, y - 13], [36, y - 10]], { c: '#453b2b', w: 1.3 });
    }
    const d = curve(t.pts.filter((_, i) => i % 2 === 0 || i === t.pts.length - 1));
    el('path', { d, fill: 'none', stroke: '#6b5a3e', 'stroke-width': 1.6, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }, svg);
    const wake = el('path', { d, fill: 'none', stroke: '#c9a46a', 'stroke-width': 2.2, pathLength: 100, 'stroke-dasharray': '0 200', 'stroke-linecap': 'round' }, svg);
    const ruin = [
      (p) => { line(p, [[-5, 9], [-5, -8]], { c: SAND, w: 2 }); line(p, [[2, 9], [2, -8]], { c: SAND, w: 2 }); line(p, [[-8, -9], [5, -10]], { c: SAND, w: 2.4 }); line(p, [[-8, 10], [6, 10]], { c: SAND, w: 2 }); },
      (p) => line(p, [[-9, 10], [-9, -3], [-5, -9], [4, -9], [9, -3], [9, 10], [4, 10], [4, 0], [-4, 0], [-4, 10]], { closed: true, c: SAND, fill: '#4a3d2a', w: 1.6, amp: .4 }),
      (p) => { line(p, [[-6, 10], [-5, -2], [0, -10], [6, -3], [7, 10]], { closed: true, c: SAND, fill: '#4a3d2a', w: 1.6, amp: .4 }); line(p, [[-2, -1], [-1, 0]], { c: SAND, amp: 0 }); line(p, [[3, -1], [4, 0]], { c: SAND, amp: 0 }); line(p, [[-1, 5], [4, 5]], { c: SAND, amp: .2 }); },
      (p) => { line(p, [[-9, 9], [0, -10], [10, 9]], { closed: true, c: SAND, fill: '#4a3d2a', w: 1.6, amp: .4 }); line(p, [[0, -10], [3, 9]], { c: SAND, w: 1.3 }); },
      (p) => { line(p, [[0, 10], [0, -4]], { c: '#8fae7a', w: 2.2 }); line(p, [[0, 4], [-6, 3], [-6, -3]], { c: '#8fae7a', w: 2 }); line(p, [[0, 1], [6, 0], [6, -6]], { c: '#8fae7a', w: 2 }); }
    ];
    const found = [];
    for (let i = 1; i < n; i++) {
      const last = i === n - 1, p = g(svg, { class: 'sm-find' });
      ruin[last ? 1 : [0, 2, 4, 3, 1][(i - 1) % 5]](p); at(p, X(i) > 39 ? 13 : 65, Y(i), rnd(-5, 5), last ? 1.35 : 1.05); found.push([i, p]);
    }
    const sky = g(svg), sun = g(sky), moon = g(sky, { style: 'transition:opacity .5s' });
    sun.style.transition = 'opacity .5s';
    blob(sun, 0, 0, 5, { c: '#f4d48a', fill: '#d69a3a' });
    for (let k = 0; k < 8; k++) { const a = k * .785; line(sun, [[Math.cos(a) * 7.5, Math.sin(a) * 7.5], [Math.cos(a) * 10, Math.sin(a) * 10]], { c: '#f4d48a', w: 1.4, amp: .1 }); }
    line(moon, [[2, -6], [-4, -4], [-6, 1], [-2, 6], [4, 5], [0, 2], [-1, -2]], { closed: true, c: '#dfe7ee', fill: '#8fa2b0', w: 1.4, amp: .2 });
    at(sky, X(0) > 39 ? 13 : 65, 13);
    const boat = g(svg), hull = g(boat);
    line(hull, [[-11, 3], [11, 2], [7, 8], [-7, 8]], { closed: true, c: SAND, fill: '#7a5a35', w: 1.6, amp: .3 });
    line(hull, [[0, 2], [0, -14]], { w: 1.6, amp: .2 }); line(hull, [[1.5, -13], [10, -7], [9, 0], [1.5, 0]], { closed: true, c: '#e08a78', fill: '#a33b30', w: 1.5, amp: .3 });
    let face = 1;
    return (pos) => {
      const s = sAt(pos), p = t.get(s), q = t.get(Math.min(s + 3, t.total));
      if (Math.abs(q.x - p.x) > .15) face = q.x > p.x ? 1 : -1;
      boat.setAttribute('transform', `translate(${f(p.x)} ${f(p.y - 2)}) scale(${face} 1) rotate(${f(Math.sin(s * .12) * 7)})`);
      wake.setAttribute('stroke-dasharray', `${f(s / t.total * 100)} 200`);
      found.forEach(([i, r]) => r.classList.toggle('on', pos > i - .5));
      const night = pos > (n - 1) / 2; show(sun, !night); show(moon, night);
    };
  }

  // ── Jief's Diner: a skewer. Every section you reach slides the next
  //    ingredient on. ────────────────────────────────────────────────
  function skewer(svg, n) {
    const C = 39, bottom = Y(n - 1) + 17;
    line(svg, [[C, 8], [C, bottom]], { c: '#c9a27a', w: 2.6 }); line(svg, [[C - 2, bottom - 4], [C, bottom + 1], [C + 2, bottom - 4]], { c: '#c9a27a', w: 2 });
    blob(svg, C, 4, 4, { c: '#c9a27a', w: 2.2 });
    const food = [
      (p) => { blob(p, 0, 0, 13, { c: '#e88a78', fill: '#a83a2e', n: 11, w: 1.9 }); [[-5, -3], [5, -4], [0, 5]].forEach(([x, y]) => blob(p, x, y, 2.6, { c: '#f0b09c', fill: '#d0604f', w: 1.1, n: 6 })); },
      (p) => { line(p, [[-15, -7], [12, -9], [16, 0], [13, 9], [-14, 8], [-17, 0]], { closed: true, c: '#c98566', fill: '#6e3d29', w: 1.9, amp: 1 }); [-8, 0, 8].forEach((x) => line(p, [[x - 3, 6], [x + 3, -6]], { c: '#3c2017', w: 2 })); },
      (p) => { line(p, [[-13, -9], [0, -11], [13, -8], [12, 9], [0, 7], [-12, 10]], { closed: true, c: '#a8c98a', fill: '#4d7a3e', w: 1.9, amp: .8 }); line(p, [[-6, -5], [-5, 4]], { c: '#d7e8b8', w: 1.4 }); },
      (p) => { blob(p, 0, 0, 13, { c: '#d9b3d6', fill: '#7a4a78', n: 11, w: 1.9 }); blob(p, 0, 0, 8.5, { c: '#d9b3d6', w: 1.3 }); blob(p, 0, 0, 4, { c: '#d9b3d6', w: 1.3, n: 6 }); },
      (p) => { line(p, [[-4, 1], [-4, 11], [4, 11], [4, 1]], { c: '#e8dcc4', fill: '#a89878', w: 1.7, amp: .3 }); line(p, [[-15, 1], [-11, -8], [0, -12], [11, -8], [15, 1]], { closed: true, c: '#e8dcc4', fill: '#8a6f52', w: 1.9, amp: .5 }); },
      (p) => { line(p, [[-15, -7], [15, -8], [16, 7], [-15, 8]], { closed: true, c: '#f4d48a', fill: '#b98a35', w: 1.9, amp: .6 }); [-9, -3, 3, 9].forEach((x) => line(p, [[x, -6], [x, 6]], { c: '#f4d48a', w: 1.2 })); line(p, [[-13, 0], [14, 0]], { c: '#f4d48a', w: 1.2 }); },
      (p) => { blob(p, 0, 0, 13, { c: '#a8c98a', fill: '#3d6332', n: 11, w: 1.9 }); blob(p, 0, 0, 9, { c: '#d7e8b8', fill: '#b9d49a', w: 1.2 }); [[-3, -2], [3, -1], [0, 4]].forEach(([x, y]) => line(p, [[x, y], [x + 1, y + 1.5]], { c: '#4d7a3e', w: 1.5, amp: 0 })); }
    ];
    const bits = Array.from({ length: n }, (_, i) => {
      const hole = line(svg, [[C - 13, Y(i) - 8], [C + 13, Y(i) - 9], [C + 13, Y(i) + 8], [C - 13, Y(i) + 8]], { closed: true, c: FAINT, w: 1.3, 'stroke-dasharray': '3 4' });
      const p = g(svg); food[i % food.length](p); p.tilt = rnd(-6, 6); p.hole = hole; return p;
    });
    const smoke = [-9, 0, 9].map((x) => line(svg, [[x, 0], [x + 3, -4], [x - 1, -8], [x + 2, -12]], { c: DIM, w: 1.4, class: 'sm-steam' }));
    return (pos) => {
      bits.forEach((p, i) => {
        const u = clamp((pos - i + .85) / .7, 0, 1), e = 1 - Math.pow(1 - u, 3), now = Math.abs(pos - i) < .5;
        show(p, u > .02); show(p.hole, u < .8); at(p, C + (1 - e) * 46, Y(i), p.tilt + (1 - e) * 50 + (now ? Math.sin(pos * 14) * 5 : 0), now ? 1.1 : 1);
      });
      const i = Math.round(pos); smoke.forEach((s, k) => at(s, C + (k - 1) * 2, Y(i) - 11));
    };
  }

  // ── Hex maze: a real little maze. The search fills cells, tries dead
  //    ends and backs out of them on the way to the flag. ────────────
  function maze(svg, n) {
    const r = 9.2, w = r * 1.732, ph = r * 1.5, cols = 4, R = Math.floor((n * RH - 8 - r) / ph), key = (c, q) => c + ',' + q;
    const pos2 = (c, q) => [9.5 + c * w + (q % 2 ? w / 2 : 0), 4 + r + q * ph];
    const near = (c, q) => (q % 2 ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]])
      .map(([a, b]) => [c + a, q + b]).filter(([a, b]) => a >= 0 && a < cols && b >= 0 && b <= R);
    // the route: wander sideways on each row, then step down
    const path = [], seen = new Set(), open = new Set(), add = (a) => { path.push(a); seen.add(key(...a)); };
    const link = (a, b) => { open.add(key(...a) + '|' + key(...b)); open.add(key(...b) + '|' + key(...a)); };
    let cur = [1, 0]; add(cur);
    for (let q = 0; q <= R; q++) {
      const goal = q % 4 < 2 ? (q % 2 ? 2 : 3) : (q % 2 ? 0 : 1);
      while (cur[0] !== goal) { const nx = [cur[0] + Math.sign(goal - cur[0]), q]; link(cur, nx); cur = nx; add(cur); }
      if (q < R) { const nx = near(...cur).filter((a) => a[1] === q + 1)[q % 2 ? 0 : 1] || near(...cur).find((a) => a[1] === q + 1); link(cur, nx); cur = nx; add(cur); }
    }
    const dead = [];
    path.forEach((a, i) => { if (i && i < path.length - 2) near(...a).filter((b) => !seen.has(key(...b))).slice(0, 1).forEach((b) => { seen.add(key(...b)); link(a, b); dead.push([b, i]); }); });
    const hex = (c, q, k = 1) => { const [x, y] = pos2(c, q); return Array.from({ length: 6 }, (_, j) => [x + Math.cos((j * 60 - 90) / 57.296) * r * k, y + Math.sin((j * 60 - 90) / 57.296) * r * k]); };
    const cell = (a, fill) => el('path', { d: 'M' + hex(...a).map((p) => p.map(f).join(' ')).join('L') + 'Z', fill, class: 'sm-cell' }, svg);
    const lit = path.map((a, i) => [cell(a, '#24586e'), i]), tried = dead.map(([a, i]) => [cell(a, '#5a3028'), i]);
    for (let q = 0; q <= R; q++) for (let c = 0; c < cols; c++) {
      const h = hex(c, q), dir = [[1, -1], [1, 0], [1, 1], [-1, 1], [-1, 0], [-1, -1]], nb = near(c, q), [x, y] = pos2(c, q);
      for (let j = 0; j < 6; j++) {
        const A = h[j], B = h[(j + 1) % 6], mx = (A[0] + B[0]) / 2 * 2 - x, my = (A[1] + B[1]) / 2 * 2 - y;
        const o = nb.find((b) => { const [u, v] = pos2(...b); return Math.hypot(u - mx, v - my) < 3; });
        if (o && (open.has(key(c, q) + '|' + key(...o)) || key(...o) < key(c, q))) continue;
        line(svg, [A, B], { c: '#7d909d', w: 1.5, amp: .35, step: 8 });
      }
    }
    const [fx, fy] = pos2(...path[path.length - 1]);
    line(svg, [[fx - 2, fy + 5], [fx - 2, fy - 6]], { w: 1.5, amp: .1 }); line(svg, [[fx - 2, fy - 6], [fx + 5, fy - 3.5], [fx - 2, fy - 1]], { closed: true, c: '#f4d48a', fill: '#b98a35', w: 1.2, amp: .2 });
    const ball = blob(svg, 0, 0, 4.2, { c: '#f4d48a', fill: '#d69a3a', w: 1.5 });
    const idx = Array.from({ length: n }, (_, i) => (i === n - 1 ? path.length - 1 : Math.max(0, path.findIndex((a) => pos2(...a)[1] >= Y(i) - 4))));
    return (pos) => {
      const i = clamp(Math.floor(pos), 0, n - 1), j = Math.min(i + 1, n - 1), k = idx[i] + (idx[j] - idx[i]) * (pos - i), a = Math.floor(k), b = Math.min(a + 1, path.length - 1);
      const p = pos2(...path[a]), q = pos2(...path[b]); at(ball, p[0] + (q[0] - p[0]) * (k - a), p[1] + (q[1] - p[1]) * (k - a));
      lit.forEach(([e, m]) => e.classList.toggle('on', m <= k + .2)); tried.forEach(([e, m]) => e.classList.toggle('on', m < k - .4));
    };
  }

  // ── OpenGL renderer: what the project drew, in order. Points, a
  //    triangle, a wireframe cube, then one with a light on it. ──────
  function render3d(svg, n) {
    const C = 37;
    line(svg, [[C, 4], [C, n * RH - 4]], { c: FAINT, w: 1.5, 'stroke-dasharray': '2 5' });
    for (let i = 0; i < n; i++) line(svg, [[C - 4, Y(i)], [C + 4, Y(i)]], { c: DIM, w: 1.5 });
    const halo = el('circle', { r: 20, fill: BG }, svg), obj = g(svg), lamp = g(svg);
    blob(lamp, 0, 0, 3.6, { c: '#f4d48a', fill: '#d69a3a', w: 1.4 });
    for (let k = 0; k < 6; k++) { const a = k * 1.047; line(lamp, [[Math.cos(a) * 5.6, Math.sin(a) * 5.6], [Math.cos(a) * 8, Math.sin(a) * 8]], { c: '#f4d48a', w: 1.2, amp: .1 }); }
    lamp.style.transition = 'opacity .3s';
    const V = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) V.push([x, y, z]);
    const F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
    const jit = V.map(() => [rnd(-.06, .06), rnd(-.06, .06)]), TRI = [[0, -1.35, 0], [1.25, .85, 0], [-1.25, .85, 0]];
    const faces = F.map(() => el('path', { 'stroke-width': 1.7, 'stroke-linejoin': 'round' }, obj));
    const tri = el('path', { fill: '#24485a', stroke: '#8fc4dc', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, obj);
    const dots = TRI.map(() => el('circle', { r: 2.4, fill: '#8fc4dc' }, obj));
    const turn = ([x, y, z], a, b) => { const u = x * Math.cos(a) + z * Math.sin(a), w = -x * Math.sin(a) + z * Math.cos(a); return [u, y * Math.cos(b) - w * Math.sin(b), y * Math.sin(b) + w * Math.cos(b)]; };
    const flat = ([x, y, z], i) => { const k = 11.5 * (1 + z * .12), j = jit[i % 8]; return [(x + j[0]) * k, (y + j[1]) * k]; };
    const D = (p) => 'M' + p.map((q) => q.map(f).join(' ')).join('L') + 'Z';
    const mix = (k) => `rgb(${[22, 52, 70].map((v, i) => Math.round(v + ([168, 227, 246][i] - v) * k)).join()})`;
    return (pos) => {
      const y = Y(0) + pos * RH, a = pos * 2.6 + .5, st = pos * 4 / Math.max(1, n - 1);
      obj.setAttribute('transform', `translate(${C} ${f(y)})`); halo.setAttribute('cx', C); halo.setAttribute('cy', y);
      const T = TRI.map((v) => flat(turn(v, st > .6 ? (st - .6) * 2.2 : 0, 0), 0));
      dots.forEach((c, i) => { show(c, st < 1.6); c.setAttribute('cx', T[i][0]); c.setAttribute('cy', T[i][1]); });
      tri.setAttribute('d', D(T)); show(tri, st >= .5 && st < 1.6);
      const la = pos * 3.2, L = [Math.cos(la) * .8, -.75, Math.sin(la) * .5 + .45], lit = st >= 2.5, P = V.map((v) => turn(v, a, -.5));
      F.map((q, i) => ({ i, q, z: q.reduce((s, v) => s + P[v][2], 0) / 4 })).forEach(({ i, q, z }) => {
        const e = faces[i], c = [0, 1, 2].map((k) => q.reduce((s, v) => s + P[v][k], 0) / 4);
        show(e, st >= 1.6 && (!lit || z > 0)); e.setAttribute('d', D(q.map((v) => flat(P[v], v))));
        const k = clamp((c[0] * L[0] + c[1] * L[1] + c[2] * L[2]) / 1.15, 0, 1);
        e.setAttribute('fill', lit ? mix(.2 + k * .8) : 'none'); e.setAttribute('stroke', lit ? '#0f1a22' : (z > 0 ? '#8fc4dc' : '#3f7690'));
      });
      show(lamp, lit); at(lamp, C + L[0] * 34, y - 12 - L[2] * 9);
    };
  }

  // ── Spider: same idea as the project. Feet stay planted until they are
  //    stretched too far, then step, in alternating groups. ──────────
  function spider(svg, n) {
    const X = (i) => 38 + 12 * Math.sin(i * 1.5 + .4), t = winding(n, X), sAt = rows(t, n);
    for (let y = 10; y < n * RH; y += 17) {
      const px = X((y - 18) / RH), s = rnd(0, 1) > .5 ? 1 : -1, x = clamp(px + s * rnd(24, 36), 6, 72), r = rnd(2.5, 5.5);
      line(svg, ring(x, y, r, 6, .8), { closed: true, c: '#4a5863', fill: PANEL, w: 1.4, amp: .5 });
    }
    const prints = g(svg), end = [X(n - 1), Y(n - 1)], web = g(svg);
    for (let k = 0; k < 8; k++) { const a = k * .785 + .2; line(web, [end, [end[0] + Math.cos(a) * 25, end[1] + Math.sin(a) * 17]], { c: '#51606b', w: 1.1, amp: .3 }); }
    [.45, .85].forEach((k) => line(web, Array.from({ length: 8 }, (_, j) => [end[0] + Math.cos(j * .785 + .2) * 25 * k, end[1] + Math.sin(j * .785 + .2) * 17 * k]), { closed: true, c: '#51606b', w: 1.1, amp: .6 }));
    const legsG = g(svg), body = g(svg);
    line(body, ring(0, -6.5, 6.2, 9, 1.15), { closed: true, fill: '#3a4650', w: 1.8, amp: .4 }); line(body, [[-2.5, -9], [0, -5], [2.5, -9]], { c: '#d0604f', w: 1.6, amp: .2 });
    blob(body, 0, 3, 4.2, { fill: '#3a4650', w: 1.8 }); [[-1.6, 5], [1.6, 5]].forEach(([x, y]) => el('circle', { cx: x, cy: y, r: 1, fill: '#e0a184' }, body));
    const home = []; [-1, 1].forEach((s) => [[13, 13], [18, 5.5], [18, -4], [12, -13]].forEach(([x, y], k) => home.push({ s, k, x: s * x, y, grp: (k + (s > 0 ? 1 : 0)) % 2 })));
    const b = { x: X(0), y: Y(0), a: 0 };
    const world = (h) => { const c = Math.cos(b.a), q = Math.sin(b.a); return [b.x + h.x * c - h.y * q, b.y + h.x * q + h.y * c]; };
    const legs = home.map((h) => { const p = world(h); return { h, p, from: p, to: p, t: 1, e: el('path', { fill: 'none', stroke: INK, 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, legsG) }; });
    let goal = 0, s = 0, raf = null, last = 0, turnOf = 0;
    const draw = () => {
      at(body, b.x, b.y, b.a * 57.296);
      legs.forEach((l) => {
        const lift = Math.sin(Math.min(l.t, 1) * 3.1416) * 2.5, c = Math.cos(b.a), q = Math.sin(b.a), rx = l.h.s * 3, ry = 3 - l.h.k * 1.8;
        const hx = b.x + rx * c - ry * q, hy = b.y + rx * q + ry * c, fx = l.p[0], fy = l.p[1] - lift, dx = fx - hx, dy = fy - hy, D = Math.hypot(dx, dy) || 1;
        // two-bone IK: both bones 12.5 long, knee pushed to the outside
        const B = 12.5, up = Math.sqrt(Math.max(2, B * B - Math.min(D, 24.5) ** 2 / 4)), sg = (l.h.k < 2 ? -1 : 1) * l.h.s;
        l.e.setAttribute('d', `M${f(hx)} ${f(hy)}L${f(hx + dx / 2 + dy / D * up * sg * .55)} ${f(hy + dy / 2 - dx / D * up * sg * .55)}L${f(fx)} ${f(fy)}`);
      });
    };
    const tick = (now) => {
      const dt = Math.min(40, now - last) / 1000; last = now;
      const gap = goal - s, v = clamp(gap * 5, -150, 150); s += Math.abs(gap) < .3 ? gap : v * dt;
      const p = t.get(s), want = (p.a - 90) / 57.296; b.x = p.x; b.y = p.y; b.a += (want - b.a) * Math.min(1, dt * 10);
      let busy = Math.abs(goal - s) > .01;
      legs.forEach((l) => { if (l.t < 1) { l.t += dt / .09; const u = Math.min(1, l.t); l.p = [l.from[0] + (l.to[0] - l.from[0]) * u, l.from[1] + (l.to[1] - l.from[1]) * u]; busy = true;
        if (l.t >= 1) { el('circle', { cx: f(l.p[0]), cy: f(l.p[1]), r: .9, fill: '#4a5863' }, prints); if (prints.childNodes.length > 90) prints.firstChild.remove(); } } });
      if (legs.every((l) => l.t >= 1)) {
        const far = (l) => { const w = world(l.h); return Math.hypot(w[0] - l.p[0], w[1] - l.p[1]); };
        const grp = [turnOf, 1 - turnOf].find((k) => legs.some((l) => l.h.grp === k && far(l) > (Math.abs(gap) > 1 ? 6 : 1.5)));
        if (grp !== undefined) { const dir = Math.sign(gap) * Math.min(6, Math.abs(gap)); legs.filter((l) => l.h.grp === grp).forEach((l) => { const w = world(l.h); l.from = l.p; l.to = [w[0] - Math.sin(b.a) * dir, w[1] + Math.cos(b.a) * dir]; l.t = 0; }); turnOf = 1 - grp; busy = true; }
      }
      draw(); raf = busy ? requestAnimationFrame(tick) : null;
    };
    const place = () => { s = goal; const p = t.get(s); b.x = p.x; b.y = p.y; b.a = (p.a - 90) / 57.296; legs.forEach((l) => { l.p = world(l.h); l.t = 1; }); draw(); };
    let first = true;
    return (pos) => {
      goal = sAt(pos);
      if (first || still) { first = false; place(); return; }
      if (raf === null) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
  }

  // ── Homepage: a pencil drawing one line down the page, and a small
  //    doodle next to every section it gets to. ──────────────────────
  function pencil(svg, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 8; k++) { const y = Y(i) + k * 4.5; if (i < n - 1 || k === 0) pts.push([16 + 5 * Math.sin((i + k / 8) * 3.1), y]); }
      if (i < n - 1 && i % 2 === 0) { const x0 = pts[pts.length - 1][0], y0 = Y(i) + 30; for (let a = 0; a <= 6.3; a += .7) pts.push([x0 + 6 - 6 * Math.cos(a), y0 - 6 * Math.sin(a)]); }
    }
    const t = track(pts), sAt = rows(t, n), d = curve(pts);
    const ink = el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 1.8, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': '0 200' }, svg);
    const o = { w: 1.7, amp: .5, step: 8 }, B = '#8fc4dc';
    const doodle = [
      (p) => { line(p, [[-9, 0], [0, -9], [9, 0]], o); line(p, [[-7, -1], [-7, 9], [7, 9], [7, -1]], o); line(p, [[-2, 9], [-2, 3], [2, 3], [2, 9]], { ...o, c: B }); },
      (p) => { blob(p, 0, -4, 4.6, o); line(p, [[-8, 10], [-6, 3], [6, 3], [8, 10]], o); line(p, [[-1.6, -3], [0, -2.2], [1.8, -3]], { ...o, c: B, amp: .1 }); },
      (p) => { line(p, [[-8, 9], [1, 0]], { ...o, w: 3 }); line(p, [[8, -8], [3, -5], [2, 0], [6, 2], [9, -2]], { ...o, c: B, w: 2 }); },
      (p) => { line(p, [[-11, 6], [-9, -5], [9, -5], [11, 6], [6, 4], [-6, 4]], { ...o, closed: true }); line(p, [[-6, -2.5], [-6, 1.5]], { ...o, c: B, amp: 0 }); line(p, [[-8, -.5], [-4, -.5]], { ...o, c: B, amp: 0 }); el('circle', { cx: 5, cy: -.5, r: 1.5, fill: B }, p); },
      (p) => { line(p, [[-6, 10], [2, -2]], { ...o, w: 2.6 }); line(p, [[-5, -6], [3, -10], [9, -3], [5, 0], [1, -4], [-3, -2]], { ...o, closed: true, c: B }); },
      (p) => { line(p, [[-10, -7], [10, -7], [10, 7], [-10, 7]], { ...o, closed: true }); line(p, [[-10, -6], [0, 2], [10, -6]], { ...o, c: B }); }
    ];
    const art = Array.from({ length: n }, (_, i) => { const p = g(svg, { class: 'sm-doodle' }); doodle[i % doodle.length](p); p.querySelectorAll('path').forEach((e) => e.setAttribute('pathLength', 1)); at(p, 56, Y(i), rnd(-6, 6), 1.05); return p; });
    const pen = g(svg);
    line(pen, [[0, 0], [-1, -7], [12, -20], [17, -15], [5, -4]], { closed: true, c: '#f4d48a', fill: '#b98a35', w: 1.5, amp: .2 });
    line(pen, [[0, 0], [-1, -7], [5, -4]], { closed: true, c: '#f4e3c4', fill: '#d8bf94', w: 1.3, amp: .1 }); line(pen, [[12, -20], [17, -15]], { c: '#e08a78', w: 3, amp: 0 });
    return (pos) => {
      const s = sAt(pos), p = t.get(s); at(pen, p.x, p.y, Math.sin(s * .35) * 7);
      ink.setAttribute('stroke-dasharray', `${f(s / t.total * 100)} 200`);
      art.forEach((a, i) => a.classList.toggle('on', pos > i - .45));
    };
  }

  const scenes = { map, conveyor, road, dunes, skewer, maze, render3d, spider, pencil };
  return {
    // returns update(pos), or null if there is no scene with that name
    build(theme, list, n) {
      const make = scenes[theme];
      if (!make) return null;
      seed = 7 + n;
      const svg = el('svg', { class: 'sm-scene', width: W, height: n * RH, viewBox: `0 0 ${W} ${n * RH}`, 'aria-hidden': 'true' });
      list.appendChild(svg);
      return make(svg, n);
    }
  };
})();
