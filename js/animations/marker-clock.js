/* „Filcóra”: percváltáskor valaki ronggyal letörli a régi számjegyet, és filctollal újrarajzolja. */
(function () {
  'use strict';

  const { DIGITS, SEG, DIGIT_X, COLON, lerp, clamp, ease, layout, header, minuteKeeper } = AniClock.digits;

  const INK = ['#1f2933', '#1f2933', '#1667c9', '#1667c9'];
  const DRAW_ORDER = 'afbgecd'; // fentről lefelé
  // A törlés útja egy számjegy fölött, L egységben (cikcakk)
  const WIPE = [[0, 0.1], [1.24, 0.25], [0, 0.55], [1.24, 0.8], [0, 1.1], [1.24, 1.35],
    [0, 1.65], [1.24, 1.9], [0, 2.15], [1.24, 2.2]];

  function create() {
    let box, W = 0, H = 0, L = 1, left = 0, top = 0, floorY = 0, dpr = 1;
    let background = null;
    let layer = null; // segédvászon a részben letörölt számjegyhez
    const keeper = minuteKeeper(createScene);

    function resize(width, height, ctx) {
      box = layout(width, height);
      ({ W, H, L, left, top, floorY } = box);
      dpr = ctx.getTransform().a;
      background = paintBoard();
      layer = document.createElement('canvas');
      layer.width = Math.max(1, Math.round(1.8 * L * dpr));
      layer.height = Math.max(1, Math.round(2.8 * L * dpr));
    }

    function paintBoard() {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      const light = g.createRadialGradient(W * 0.4, H * 0.3, 0, W / 2, H / 2, Math.max(W, H) * 0.8);
      light.addColorStop(0, '#ffffff');
      light.addColorStop(1, '#dde3e8');
      g.fillStyle = light;
      g.fillRect(0, 0, W, H);
      // alumínium tálca a tábla alján, alatta a fal
      const edge = L * 0.16;
      const wall = g.createLinearGradient(0, floorY, 0, Math.max(H, floorY + 1));
      wall.addColorStop(0, '#8b7562');
      wall.addColorStop(1, '#a9927c');
      g.fillStyle = wall;
      g.fillRect(0, floorY, W, H - floorY);
      const metal = g.createLinearGradient(0, floorY - edge / 2, 0, floorY + edge / 2);
      metal.addColorStop(0, '#f4f6f8');
      metal.addColorStop(1, '#8d99a5');
      g.fillStyle = metal;
      g.fillRect(0, floorY - edge / 2, W, edge);
      return c;
    }

    /* ---------- számjegyek filctollal ---------- */

    // Determinisztikus „kézremegés”, hogy a vonal képkockák között ne ugráljon
    const wobble = (seed, i) => Math.sin(seed * 12.9898 + i * 4.1414) * L * 0.006;

    function segmentEnds(digit, seg) {
      const [x, y, vertical] = SEG[seg];
      const cx = left + (DIGIT_X[digit] + x) * L, cy = top + y * L, half = 0.36 * L;
      return vertical ? [cx, cy - half, cx, cy + half] : [cx - half, cy, cx + half, cy];
    }

    // Egy szegmens megrajzolása a teljes hossz p arányáig (két párhuzamos filcvonás)
    function inkSegment(g, digit, seg, p, color) {
      if (p <= 0) return;
      const [x1, y1, x2, y2] = segmentEnds(digit, seg);
      const vertical = x1 === x2;
      const seed = digit * 7 + DRAW_ORDER.indexOf(seg) + 1;
      g.strokeStyle = color;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [pass, offset, width] of [[0, -0.035, 0.13], [1, 0.04, 0.11]]) {
        g.lineWidth = width * L;
        g.globalAlpha = pass ? 0.82 : 0.93;
        g.beginPath();
        const steps = 10;
        for (let i = 0; i <= steps; i++) {
          const q = Math.min(i / steps, p);
          const shift = offset * L + wobble(seed + pass * 31, i);
          const x = lerp(x1, x2, q) + (vertical ? shift : 0);
          const y = lerp(y1, y2, q) + (vertical ? 0 : shift);
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
          if (i / steps >= p) break;
        }
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    function inkDigit(g, digit, value, color) {
      for (const s of DIGITS[+value]) inkSegment(g, digit, s, 1, color);
    }

    // Halvány maszat: a letörölt filc nyoma
    function smudge(ctx, digit) {
      ctx.fillStyle = 'rgba(90,110,130,.035)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(left + (DIGIT_X[digit] + 0.62 + Math.sin(i * 2.3 + digit) * 0.3) * L,
          top + (0.2 + i * 0.3) * L, 0.62 * L, 0.2 * L, Math.sin(i + digit) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function wipePoint(digit, p) {
      const at = clamp(p) * (WIPE.length - 1);
      const i = Math.min(WIPE.length - 2, Math.floor(at));
      return {
        x: left + (DIGIT_X[digit] + lerp(WIPE[i][0], WIPE[i + 1][0], at - i)) * L,
        y: top + lerp(WIPE[i][1], WIPE[i + 1][1], at - i) * L
      };
    }

    // A régi számjegy, a rongy eddigi útja mentén kiradírozva
    function wipedDigit(ctx, digit, value, p) {
      const g = layer.getContext('2d');
      const ox = left + (DIGIT_X[digit] - 0.28) * L, oy = top - 0.28 * L;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, layer.width, layer.height);
      g.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
      inkDigit(g, digit, value, INK[digit]);
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = '#000';
      g.lineWidth = 0.55 * L;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      const steps = 60;
      for (let i = 0; i <= Math.ceil(steps * p); i++) {
        const q = wipePoint(digit, Math.min(p, i / steps));
        if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
      }
      g.stroke();
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(layer, ox, oy, layer.width / dpr, layer.height / dpr);
    }

    /* ---------- forgatókönyv ---------- */

    // Minden lépés egy eszközpozíciót ad (ahol a rongy vagy a toll hegye jár),
    // mindig az aktuális méretekből, így átméretezés közben sem csúszik el.
    function createScene(from, to) {
      const steps = [];
      const add = (dur, run) => steps.push({ dur, run });
      const rest = () => top + 1.6 * L;
      const changed = [0, 1, 2, 3].filter(i => from[i] !== to[i]);
      let last = () => ({ x: -1.6 * L, y: rest() });

      // átvezetés az előző pontból a következőbe
      const move = (dur, target, tool, extra) => {
        const origin = last;
        add(dur, p => {
          const a = origin(), b = target(), q = ease(p);
          return Object.assign({ x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), tool }, extra);
        });
        last = target;
      };

      changed.forEach((d, n) => {
        move(n ? 0.9 : 2.4, () => wipePoint(d, 0), 'rag', { walk: true });
        add(2.2, p => Object.assign(wipePoint(d, p), { tool: 'rag', wiping: { digit: d, p } }));
        last = () => wipePoint(d, 1);

        const strokes = [...DRAW_ORDER].filter(s => DIGITS[+to[d]].includes(s));
        const end = (s, k) => () => {
          const [x1, y1, x2, y2] = segmentEnds(d, s);
          return { x: k ? x2 : x1, y: k ? y2 : y1 };
        };
        strokes.forEach((s, i) => {
          move(i ? 0.25 : 0.8, end(s, 0), 'marker', { digit: d });
          add(0.55, p => {
            const [x1, y1, x2, y2] = segmentEnds(d, s);
            return { x: lerp(x1, x2, p), y: lerp(y1, y2, p), tool: 'marker', digit: d, drawing: { digit: d, seg: s, p } };
          });
          last = end(s, 1);
        });
      });
      move(2.6, () => ({ x: W + 2 * L, y: rest() }), 'marker', { walk: true, digit: 3 });

      return { steps, to, changed, duration: steps.reduce((sum, s) => sum + s.dur, 0) };
    }

    /* ---------- a rajzoló ember ---------- */

    function limb(ctx, points, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * L;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }

    function disc(ctx, x, y, r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Könyök két egyforma karszakaszhoz; ha a cél túl messze van, a kar megnyúlik (rajzfilmesen)
    function elbow(sx, sy, hx, hy) {
      const arm = 0.6 * L, dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1;
      const bend = Math.sqrt(Math.max(0, arm * arm - d * d / 4));
      return [sx + dx / 2 - dy / d * bend, sy + dy / 2 + dx / d * bend];
    }

    function rag(ctx, x, y) {
      ctx.fillStyle = '#e8b04a';
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = i / 14 * Math.PI * 2, r = L * (0.25 + 0.05 * Math.sin(i * 2.6));
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.8;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.fill();
      limb(ctx, [[x - 0.13 * L, y - 0.05 * L], [x, y + 0.04 * L], [x + 0.14 * L, y - 0.06 * L]], 0.025, '#b9832a');
    }

    // A toll hegye pontosan (x, y)-ban van
    function marker(ctx, x, y, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.55); // a toll lefelé-balra áll a kéz felé
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-0.06 * L, 0.14 * L);
      ctx.lineTo(0.06 * L, 0.14 * L);
      ctx.fill();
      ctx.fillStyle = '#c9d1d8';
      ctx.fillRect(-0.09 * L, 0.13 * L, 0.18 * L, 0.1 * L);
      ctx.fillStyle = '#2d333b';
      ctx.fillRect(-0.13 * L, 0.22 * L, 0.26 * L, 0.62 * L);
      ctx.fillStyle = color;
      ctx.fillRect(-0.13 * L, 0.34 * L, 0.26 * L, 0.24 * L);
      ctx.restore();
    }

    function person(ctx, pose, time) {
      const marking = pose.tool === 'marker';
      const hx = marking ? pose.x - 0.3 * L : pose.x;
      const hy = marking ? pose.y + 0.48 * L : pose.y;
      // a rajzolás mellett balra áll, de a tábla szélén sem lóg ki
      const x = Math.max(pose.x - 0.8 * L, Math.min(0.35 * L, 2 * pose.x + 0.35 * L));
      const swing = pose.walk ? Math.sin(time * 9) : 0;
      const bob = -Math.abs(swing) * 0.05 * L;
      const hip = floorY - 0.72 * L + bob, shoulder = hip - 0.56 * L;
      // lábak
      for (const s of [-1, 1]) {
        const fx = x + s * 0.17 * L + s * swing * 0.22 * L;
        const fy = floorY - 0.07 * L - Math.max(0, s * Math.cos(time * 9) * (pose.walk ? 1 : 0)) * 0.1 * L;
        limb(ctx, [[x + s * 0.1 * L, hip], [fx, fy]], 0.17, '#34465c');
        limb(ctx, [[fx, fy], [fx + 0.13 * L, fy + 0.01 * L]], 0.13, '#20242b');
      }
      // szabad (bal) kar, mögötte a törzs
      const fx = x - 0.3 * L - swing * 0.2 * L, fy = hip + 0.02 * L;
      limb(ctx, [[x - 0.16 * L, shoulder + 0.05 * L], [x - 0.36 * L, shoulder + 0.34 * L], [fx, fy]], 0.13, '#b8443b');
      disc(ctx, fx, fy, 0.085 * L, '#f0bb90');
      limb(ctx, [[x, shoulder + 0.08 * L], [x, hip]], 0.46, '#d9534a');
      // fej: a rajz felé néz
      const headY = shoulder - 0.3 * L;
      disc(ctx, x + 0.03 * L, headY, 0.25 * L, '#f0bb90');
      ctx.fillStyle = '#4a2f1d';
      ctx.beginPath();
      ctx.arc(x + 0.01 * L, headY - 0.04 * L, 0.27 * L, Math.PI * 0.8, Math.PI * 1.9);
      ctx.fill();
      disc(ctx, x + 0.11 * L, headY - 0.02 * L, 0.028 * L, '#2a1c14');
      disc(ctx, x + 0.22 * L, headY - 0.02 * L, 0.028 * L, '#2a1c14');
      limb(ctx, [[x + 0.1 * L, headY + 0.11 * L], [x + 0.2 * L, headY + 0.1 * L]], 0.025, '#9a4a3a');
      // dolgozó (jobb) kar az eszközzel
      const sx = x + 0.17 * L, sy = shoulder + 0.07 * L;
      limb(ctx, [[sx, sy], elbow(sx, sy, hx, hy), [hx, hy]], 0.13, '#d9534a');
      if (marking) marker(ctx, pose.x, pose.y, INK[pose.digit === undefined ? 0 : pose.digit]);
      else rag(ctx, hx, hy);
      disc(ctx, hx, hy, 0.1 * L, '#f0bb90');
    }

    /* ---------- képkocka ---------- */

    function frame(ctx, now) {
      const { shown, scene, time } = keeper.tick(now);
      ctx.drawImage(background, 0, 0, W, H);
      header(ctx, box, now, '#1f2933', 'rgba(31,41,51,.6)');

      // Meddig jutott a jelenet: letörölt, rajzolt szegmensek és az ember helye
      const wiped = {}, drawn = {};
      let pose = null;
      if (scene) {
        let elapsed = 0;
        for (const step of scene.steps) {
          const p = clamp((time - elapsed) / step.dur);
          const state = step.run(p);
          if (state.wiping) wiped[state.wiping.digit] = state.wiping.p;
          if (state.drawing) {
            const { digit, seg } = state.drawing;
            (drawn[digit] = drawn[digit] || {})[seg] = state.drawing.p;
          }
          elapsed += step.dur;
          if (time < elapsed) { pose = state; break; }
        }
      }

      for (let i = 0; i < 4; i++) {
        const progress = wiped[i];
        if (progress === undefined) {
          inkDigit(ctx, i, shown[i], INK[i]);
          continue;
        }
        smudge(ctx, i);
        if (progress < 1) wipedDigit(ctx, i, shown[i], progress);
        for (const s in drawn[i]) inkSegment(ctx, i, s, drawn[i][s], INK[i]);
      }

      COLON.y.forEach(y => {
        ctx.globalAlpha = now.getSeconds() % 2 ? 0.4 : 0.93;
        disc(ctx, left + COLON.x * L, top + y * L, 0.12 * L, INK[0]);
      });
      ctx.globalAlpha = 1;

      if (pose) person(ctx, pose, time);
    }

    return { resize, frame, demo: keeper.demo, busy: keeper.busy };
  }

  AniClock.register({ id: 'marker-clock', name: 'Filcóra', create });
})();
