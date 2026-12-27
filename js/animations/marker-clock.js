/* „Filcóra”: rajzlapon egy nagy kéz ronggyal letörli a régi számjegyet, majd filctollal újrarajzolja. */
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
    let U = 1;           // a kéz léptéke
    let layer = null; // segédvászon a részben letörölt számjegyhez
    const keeper = minuteKeeper(createScene);

    function resize(width, height, ctx) {
      box = layout(width, height);
      ({ W, H, L, left, top, floorY } = box);
      dpr = ctx.getTransform().a;
      U = Math.max(L * 0.85, H * 0.1);
      // a kezeket előre kirendereljük, hogy percváltáskor ne akadjon
      setTimeout(() => { AniClock.hand('rag', ''); AniClock.hand('marker', INK[0]); AniClock.hand('marker', INK[2]); }, 50);
      background = paintPaper();
      layer = document.createElement('canvas');
      layer.width = Math.max(1, Math.round(1.8 * L * dpr));
      layer.height = Math.max(1, Math.round(2.8 * L * dpr));
    }

    // Fa asztallapon fekvő, szemcsés rajzlap
    function paintPaper() {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      g.fillStyle = '#8a5f3d';
      g.fillRect(0, 0, W, H);
      for (let y = 0, i = 0; y < H; y += 7, i++) {
        g.fillStyle = `rgba(${i % 3 ? '60,35,18' : '190,140,95'},${0.12 + 0.1 * Math.abs(Math.sin(i * 7.3))})`;
        g.fillRect(0, y + Math.sin(i * 3.7) * 3, W, 2 + 3 * Math.abs(Math.sin(i * 1.9)));
      }
      const m = Math.max(5, Math.min(W, H) * 0.022);
      g.shadowColor = 'rgba(0,0,0,.45)';
      g.shadowBlur = m * 1.5 * dpr;
      g.shadowOffsetY = m * 0.4 * dpr;
      g.fillStyle = '#f7f3e9';
      g.fillRect(m, m, W - 2 * m, H - 2 * m);
      g.shadowColor = 'transparent';
      // papírszemcse
      for (let i = 0, n = Math.min(16000, W * H / 90); i < n; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(120,100,70,.10)' : 'rgba(255,255,255,.7)';
        g.fillRect(m + Math.random() * (W - 2 * m), m + Math.random() * (H - 2 * m), 1.3, 1.3);
      }
      // ragasztószalag a sarkokon
      for (const [x, y, a] of [[m, m, -0.79], [W - m, m, 0.79], [m, H - m, 0.79], [W - m, H - m, -0.79]]) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.fillStyle = 'rgba(214,196,140,.75)';
        g.fillRect(-m * 2.2, -m * 0.7, m * 4.4, m * 1.4);
        g.restore();
      }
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
      for (const s of DIGITS[value]) inkSegment(g, digit, s, 1, color);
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

    // Minden lépés egy eszközpozíciót ad (ahol a rongy közepe vagy a toll hegye jár),
    // mindig az aktuális méretekből, így átméretezés közben sem csúszik el.
    function createScene(from, to) {
      const steps = [];
      const add = (dur, run) => steps.push({ dur, run });
      const changed = [0, 1, 2, 3].filter(i => from[i] !== to[i]);
      const outside = () => ({ x: W + 2.5 * U, y: H + 1.2 * U });
      let last = outside;

      // átvezetés az előző pontból a következőbe
      const move = (dur, target, tool, digit) => {
        const origin = last;
        add(dur, p => {
          const a = origin(), b = target(), q = ease(p);
          return { x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q), tool, digit };
        });
        last = target;
      };

      // 1. a kéz a ronggyal bejön, és letörli a változó számjegyeket
      changed.forEach((d, n) => {
        move(n ? 0.6 : 1.3, () => wipePoint(d, 0), 'rag');
        add(2, p => Object.assign(wipePoint(d, p), { tool: 'rag', wiping: { digit: d, p } }));
        last = () => wipePoint(d, 1);
      });
      // 2. kimegy a képből, filctollat vesz a kezébe
      move(1, outside, 'rag');
      add(0.6, () => Object.assign(outside(), { tool: 'none' }));
      // 3. visszajön és megrajzolja az új számjegyeket
      changed.forEach((d, n) => {
        const strokes = [...DRAW_ORDER].filter(s => DIGITS[to[d]].includes(s));
        const end = (s, k) => () => {
          const [x1, y1, x2, y2] = segmentEnds(d, s);
          return { x: k ? x2 : x1, y: k ? y2 : y1 };
        };
        strokes.forEach((s, i) => {
          move(i ? 0.25 : n ? 0.6 : 1.3, end(s, 0), 'marker', d);
          add(0.55, p => {
            const [x1, y1, x2, y2] = segmentEnds(d, s);
            return { x: lerp(x1, x2, p), y: lerp(y1, y2, p), tool: 'marker', digit: d, drawing: { digit: d, seg: s, p } };
          });
          last = end(s, 1);
        });
      });
      move(1.3, outside, 'marker', changed[changed.length - 1]);

      return { steps, to, changed, duration: steps.reduce((sum, s) => sum + s.dur, 0) };
    }

    /* ---------- a nagy kéz (a renderelés a js/hand.js-ben) ---------- */

    function hand(ctx, pose) {
      const image = AniClock.hand(pose.tool, pose.tool === 'marker' ? INK[pose.digit || 0] : '');
      const scale = U / image.unit;
      ctx.drawImage(image.canvas, pose.x - image.x * scale, pose.y - image.y * scale,
        image.canvas.width * scale, image.canvas.height * scale);
    }

    function disc(ctx, x, y, r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    /* ---------- képkocka ---------- */

    function frame(ctx, now) {
      const { shown, scene, time } = keeper.tick(now);
      ctx.drawImage(background, 0, 0, W, H);
      header(ctx, box, now, '#3a342a', 'rgba(58,52,42,.65)');

      // Meddig jutott a jelenet: letörölt, rajzolt szegmensek és a kéz helye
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

      if (pose && pose.tool !== 'none') hand(ctx, pose);
    }

    return { resize, frame, demo: keeper.demo, busy: keeper.busy };
  }

  AniClock.register({ id: 'marker-clock', name: 'Filcóra', create });
})();
