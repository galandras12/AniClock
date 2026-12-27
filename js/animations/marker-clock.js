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
    let sprites = {};    // előre megrajzolt kezek árnyékkal
    let layer = null; // segédvászon a részben letörölt számjegyhez
    const keeper = minuteKeeper(createScene);

    function resize(width, height, ctx) {
      box = layout(width, height);
      ({ W, H, L, left, top, floorY } = box);
      dpr = ctx.getTransform().a;
      U = L * 0.82;
      sprites = {};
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
        const strokes = [...DRAW_ORDER].filter(s => DIGITS[+to[d]].includes(s));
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

    /* ---------- a nagy kéz (egység: U, az eszköz pontja a (0,0)) ---------- */

    const SKIN = '#e9b18b', SKIN_EDGE = '#a9664a';
    // hol csatlakozik az alkar
    const WRIST = { marker: [1.85, 0.8], rag: [1.15, 1.15] };

    // Bőrárnyalat: a fény bal felülről jön
    function skinShade(g) {
      const light = g.createLinearGradient(-0.6, -1.1, 2.0, 1.5);
      light.addColorStop(0, '#f6c8a6');
      light.addColorStop(0.55, '#e3a57f');
      light.addColorStop(1, '#c4835f');
      return light;
    }

    function outline(g) {
      g.fill();
      g.strokeStyle = 'rgba(140,80,55,.6)';
      g.lineWidth = 0.016;
      g.stroke();
    }

    // Ívelt, elkeskenyedő, lekerekített alak (ujj, kar): kezdőpont, vezérlőpont, végpont
    function tube(g, p0, c, p1, r0, r1, color, edge) {
      const left = [], right = [];
      let first, lastAngle;
      for (let i = 0; i <= 18; i++) {
        const t = i / 18, u = 1 - t;
        const x = u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0];
        const y = u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1];
        const a = Math.atan2(u * (c[1] - p0[1]) + t * (p1[1] - c[1]), u * (c[0] - p0[0]) + t * (p1[0] - c[0]));
        const r = lerp(r0, r1, t);
        left.push([x - Math.sin(a) * r, y + Math.cos(a) * r]);
        right.push([x + Math.sin(a) * r, y - Math.cos(a) * r]);
        if (!i) first = a;
        lastAngle = a;
      }
      g.beginPath();
      left.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.arc(p1[0], p1[1], r1, lastAngle + Math.PI / 2, lastAngle - Math.PI / 2, true);
      right.reverse().forEach(([x, y]) => g.lineTo(x, y));
      g.arc(p0[0], p0[1], r0, first - Math.PI / 2, first + Math.PI / 2, true);
      g.closePath();
      g.fillStyle = color === SKIN ? skinShade(g) : color;
      g.fill();
      if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = 0.016;
        g.stroke();
      }
    }

    // Ujj fénycsíkkal, ízületi ráncokkal és igény szerint körömmel
    function finger(g, p0, c, p1, r0, r1, nail) {
      tube(g, p0, c, p1, r0, r1, SKIN, SKIN_EDGE);
      const at = t => [0, 1].map(k => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p1[k]);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,226,206,.22)';
      g.lineWidth = r1 * 0.75;
      g.beginPath();
      g.moveTo(...at(0.25));
      g.quadraticCurveTo(...at(0.5), ...at(0.75));
      g.stroke();
      const [mx, my] = at(0.52), [nx, ny] = at(0.58);
      const a = Math.atan2(ny - my, nx - mx) + Math.PI / 2;
      g.strokeStyle = 'rgba(150,80,55,.22)';
      g.lineWidth = 0.016;
      for (const k of [-0.035, 0.035]) {
        const ox = mx + Math.cos(a - Math.PI / 2) * k, oy = my + Math.sin(a - Math.PI / 2) * k;
        g.beginPath();
        g.moveTo(ox - Math.cos(a) * r0 * 0.45, oy - Math.sin(a) * r0 * 0.45);
        g.lineTo(ox + Math.cos(a) * r0 * 0.45, oy + Math.sin(a) * r0 * 0.45);
        g.stroke();
      }
      if (nail) {
        const [bx, by] = at(0.88);
        g.save();
        g.translate(bx, by);
        g.rotate(Math.atan2(p1[1] - c[1], p1[0] - c[0]));
        g.fillStyle = '#f3c9b8';
        g.beginPath();
        g.ellipse(0.02, 0, r1 * 0.85, r1 * 0.58, 0, 0, Math.PI * 2);
        outline(g);
        g.restore();
      }
    }

    function markerHand(g, color) {
      g.fillStyle = skinShade(g);
      g.beginPath(); // tenyér
      g.moveTo(0.85, -0.72);
      g.bezierCurveTo(1.35, -1.02, 1.9, -0.35, 2.22, 0.5);
      g.lineTo(1.55, 1.16);
      g.bezierCurveTo(1.15, 1.02, 0.8, 0.85, 0.72, 0.45);
      g.closePath();
      outline(g);
      finger(g, [1.3, 0.72], [0.82, 1.02], [0.7, 0.62], 0.21, 0.14);
      finger(g, [1.18, 0.42], [0.55, 0.68], [0.52, 0.28], 0.23, 0.15);
      finger(g, [1.08, 0.08], [0.45, 0.3], [0.44, -0.1], 0.24, 0.16);
      // filctoll: a hegye a (0,0)-ban, a vége jobbra fölfelé
      g.save();
      g.rotate(-0.9);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0.24, -0.09);
      g.lineTo(0.24, 0.09);
      g.fill();
      g.fillStyle = '#c9d1d8';
      g.fillRect(0.22, -0.13, 0.17, 0.26);
      const barrel = g.createLinearGradient(0, -0.21, 0, 0.21);
      barrel.addColorStop(0, '#59626e');
      barrel.addColorStop(0.35, '#2f3640');
      barrel.addColorStop(1, '#171b21');
      g.fillStyle = barrel;
      g.beginPath();
      g.roundRect(0.37, -0.21, 1.85, 0.42, 0.07);
      g.fill();
      g.fillStyle = color;
      g.fillRect(1.15, -0.21, 0.55, 0.42);
      g.fillRect(2.18, -0.18, 0.22, 0.36);
      g.restore();
      finger(g, [1.25, -0.6], [0.7, -1.1], [0.3, -0.58], 0.25, 0.15, true);
      finger(g, [1.7, 0.45], [1.25, -0.05], [0.62, -0.4], 0.36, 0.17, true);
    }

    function ragHand(g) {
      g.fillStyle = '#e7b552'; // törlőrongy
      g.beginPath();
      g.moveTo(-0.95, -0.35);
      g.bezierCurveTo(-0.65, -1.15, 0.1, -0.8, 0.55, -0.95);
      g.bezierCurveTo(1.25, -0.9, 1.0, -0.2, 1.3, 0.25);
      g.bezierCurveTo(1.35, 0.95, 0.55, 0.8, 0.2, 1.1);
      g.bezierCurveTo(-0.45, 1.25, -0.5, 0.65, -0.95, 0.5);
      g.bezierCurveTo(-1.25, 0.2, -0.85, 0, -0.95, -0.35);
      g.fill();
      g.strokeStyle = '#b98226';
      g.lineWidth = 0.035;
      for (const [x, y, x2, y2] of [[-0.75, -0.3, -0.2, -0.55], [-0.7, 0.3, -0.3, 0.15], [0.55, -0.75, 0.95, -0.35], [0, 0.95, 0.55, 0.75]]) {
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo((x + x2) / 2, y - 0.1, x2, y2);
        g.stroke();
      }
      g.fillStyle = skinShade(g);
      g.beginPath(); // tenyér
      g.moveTo(0.05, 0.4);
      g.bezierCurveTo(0.2, -0.1, 0.8, -0.15, 1.15, 0.3);
      g.lineTo(1.55, 0.95);
      g.lineTo(0.85, 1.5);
      g.bezierCurveTo(0.45, 1.25, 0.05, 0.95, 0.05, 0.4);
      outline(g);
      finger(g, [0.35, 0.95], [-0.15, 1.0], [-0.55, 0.55], 0.27, 0.15, true);
      finger(g, [0.35, 0.3], [-0.1, -0.2], [-0.62, -0.4], 0.23, 0.15);
      finger(g, [0.6, 0.18], [0.3, -0.45], [-0.1, -0.78], 0.23, 0.15);
      finger(g, [0.88, 0.25], [0.72, -0.35], [0.45, -0.72], 0.22, 0.14);
      finger(g, [1.08, 0.48], [1.1, -0.02], [0.95, -0.4], 0.2, 0.13);
    }

    // Ingujj egyenes szegélyű mandzsettával
    function sleeve(ctx, from, to) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      ctx.save();
      ctx.translate(...from);
      ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]));
      const cloth = ctx.createLinearGradient(0, -0.7, 0, 0.7);
      cloth.addColorStop(0, '#4c739b');
      cloth.addColorStop(0.5, '#35587c');
      cloth.addColorStop(1, '#213a55');
      ctx.fillStyle = cloth;
      ctx.beginPath();
      ctx.moveTo(0, -0.6);
      ctx.lineTo(length, -1);
      ctx.lineTo(length, 1);
      ctx.lineTo(0, 0.6);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-0.06, -0.65, 0.36, 1.3, 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,30,50,.45)';
      ctx.lineWidth = 0.022;
      ctx.stroke();
      disc(ctx, 0.12, 0.42, 0.06, '#dfe6ee');
      ctx.restore();
    }

    // A kéz egyszer megrajzolva, puha árnyékkal; utána csak mozgatni kell
    function sprite(tool, color) {
      const key = tool + color;
      if (sprites[key]) return sprites[key];
      const size = Math.ceil(4.6 * U * dpr);
      const flat = document.createElement('canvas'), shaded = document.createElement('canvas');
      flat.width = flat.height = shaded.width = shaded.height = size;
      const f = flat.getContext('2d');
      f.scale(U * dpr, U * dpr);
      f.translate(1.5, 2.1);
      if (tool === 'marker') markerHand(f, color); else ragHand(f);
      const g = shaded.getContext('2d');
      g.shadowColor = 'rgba(60,40,20,.3)';
      g.shadowBlur = 0.16 * U * dpr;
      g.shadowOffsetX = g.shadowOffsetY = 0.13 * U * dpr;
      g.drawImage(flat, 0, 0);
      return (sprites[key] = shaded);
    }

    function hand(ctx, pose) {
      const color = INK[pose.digit === undefined ? 0 : pose.digit];
      const [wx, wy] = WRIST[pose.tool];
      // az alkar mindig a kép aljából nyúlik be, a kéz mozgását követve
      const reach = Math.max(3, (H - pose.y) / U + 2);
      const elbowAt = [wx + reach * 0.55, wy + reach];
      const mid = k => [lerp(wx, elbowAt[0], k), lerp(wy, elbowAt[1], k)];
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.scale(U, U);
      ctx.save();
      ctx.translate(0.13, 0.13);
      tube(ctx, [wx - 0.1, wy - 0.15], mid(0.5), elbowAt, 0.5, 0.95, 'rgba(60,40,20,.14)');
      ctx.restore();
      tube(ctx, [wx - 0.12, wy - 0.18], mid(0.25), mid(0.45), 0.46, 0.55, SKIN, SKIN_EDGE);
      sleeve(ctx, mid(0.22), elbowAt);
      ctx.restore();
      const image = sprite(pose.tool, pose.tool === 'marker' ? color : '');
      ctx.drawImage(image, pose.x - 1.5 * U, pose.y - 2.1 * U, image.width / dpr, image.height / dpr);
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
