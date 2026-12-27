/* „Létrás szerelők”: percváltáskor kis emberek rendezik át a hétszegmenses számjegyeket. */
(function () {
  'use strict';

  const { DIGITS, SEG, DIGIT_X, COLON, lerp, clamp, ease, layout, header, minuteKeeper } = AniClock.digits;

  // Vízszintes darabnál a létra kicsit oldalra kerül, hogy a szerelők ne takarják egymást
  const SHIFT = { a: -0.22, g: 0.22, d: 0 };
  const COLORS = ['#f6f1e1', '#f6f1e1', '#ffd257', '#ffd257'];
  const CREW = [
    ['#ffc928', '#2f6fd6'], ['#ff6b4a', '#35506b'], ['#5fd07a', '#7a4fb5'],
    ['#ffffff', '#d9772b'], ['#ff8fc7', '#2b8c86'], ['#7fd8ff', '#8a5a3b']
  ];

  function create() {
    let box, W = 0, H = 0, L = 1, h = 1, t = 1, left = 0, top = 0, floorY = 0;
    let background = null;
    let segments = null;   // 4 db Set: mely szegmensek látszanak
    const keeper = minuteKeeper(createScene);

    function resize(width, height, ctx) {
      box = layout(width, height);
      ({ W, H, L, left, top, floorY } = box);
      t = 0.24 * L;
      h = 0.62 * L;
      background = paintBackground(ctx.getTransform().a);
    }

    function paintBackground(dpr) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      const sky = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75);
      sky.addColorStop(0, '#1e7fd0');
      sky.addColorStop(1, '#083a73');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.035)';
      const step = Math.max(6, L * 0.09);
      for (let x = 0; x < W; x += step) g.fillRect(x, 0, step * 0.4, H);
      // padló
      const fh = L * 0.2;
      const ground = g.createLinearGradient(0, floorY, 0, Math.max(H, floorY + 1));
      ground.addColorStop(0, '#062a55');
      ground.addColorStop(1, '#0a4480');
      g.fillStyle = ground;
      g.fillRect(0, floorY, W, H - floorY);
      g.fillStyle = '#4f9fe0';
      g.fillRect(0, floorY, W, fh * 0.25);
      g.fillStyle = '#8fd0ff';
      for (let x = 0; x < W; x += fh * 2) {
        g.beginPath();
        g.moveTo(x + fh * 0.5, floorY + fh * 0.45);
        g.lineTo(x + fh * 1.5, floorY + fh * 0.45);
        g.lineTo(x + fh * 1.1, floorY + fh);
        g.lineTo(x + fh * 0.1, floorY + fh);
        g.fill();
      }
      return c;
    }

    // A szegmens helye a képernyőn
    function slot(job) {
      const [x, y, vertical] = SEG[job.seg];
      return {
        x: left + (DIGIT_X[job.digit] + x) * L,
        y: top + y * L,
        a: vertical ? Math.PI / 2 : 0
      };
    }
    const ladderX = job => slot(job).x + (SHIFT[job.seg] || 0) * L;
    // Ide kell felmásznia, hogy a feje fölött elérje a darabot
    const climbY = job => Math.min(floorY, slot(job).y + 1.08 * h);

    /* ---------- forgatókönyv ---------- */

    function plan(from, to) {
      const removes = [], adds = [];
      for (let i = 0; i < 4; i++) {
        const a = DIGITS[+from[i]], b = DIGITS[+to[i]];
        for (const s of a) if (!b.includes(s)) removes.push({ digit: i, seg: s });
        for (const s of b) if (!a.includes(s)) adds.push({ digit: i, seg: s });
      }
      const jobs = [];
      while (removes.length || adds.length) {
        jobs.push({ src: removes.shift() || null, dst: adds.shift() || null });
      }
      // A legtávolabbi (jobb szélső) feladat gazdája érkezik elsőnek
      jobs.sort((p, q) => slot(q.src || q.dst).x - slot(p.src || p.dst).x);
      return jobs;
    }

    function createScene(from, to) {
      const jobs = plan(from, to);
      const speed = Math.max(2.2 * L, W / 6.5); // px/s: nagy kijelzőn is legfeljebb ~7 s az átkelés
      const gap = Math.min(0.7, 7 / Math.max(1, jobs.length));
      jobs.forEach((job, i) => {
        job.delay = i * gap;
        job.crew = CREW[i % CREW.length];
        job.steps = script(job, speed);
        job.duration = job.steps.reduce((s, x) => s + x.dur, 0);
      });
      return {
        jobs,
        duration: Math.max(0, ...jobs.map(j => j.delay + j.duration))
      };
    }

    // Lépéssor; minden lépés a pillanatnyi méretekből számol, így átméretezés közben sem csúszik el
    function script(job, speed) {
      const steps = [];
      const add = (dur, draw) => steps.push({ dur, draw });
      const off = () => 1.6 * L;
      const base = (x, extra) => Object.assign({ x, y: floorY, dir: 1, walk: false, climb: false, ladder: 0 }, extra);
      const walk = (fromX, toX, seg) => {
        const dur = Math.max(0.5, Math.abs(toX() - fromX()) / speed);
        add(dur, p => base(lerp(fromX(), toX(), p), {
          dir: toX() >= fromX() ? 1 : -1, walk: true, seg: seg && seg()
        }));
      };
      // Létra felállítása, mászás, fogás/felrakás, lemászás, létra felvétele
      const visit = (target, placing) => {
        const x = () => ladderX(target);
        const held = () => ({ x: x(), y: climbY(target) - 1.08 * h, a: 0 });
        const carry = placing ? () => 'hand' : () => null;
        const after = placing ? () => null : () => 'hand';
        const up = p => lerp(floorY, climbY(target), p);
        add(0.6, p => base(x(), { ladder: ease(p), target, seg: carry() }));
        add(0.9, p => base(x(), { y: up(p), ladder: 1, climb: true, target, seg: carry() }));
        add(0.7, p => {
          const s = slot(target), k = held(), q = ease(placing ? p : 1 - p);
          return base(x(), {
            y: climbY(target), ladder: 1, target, reach: target,
            seg: { x: lerp(k.x, s.x, q), y: lerp(k.y, s.y, q), a: lerp(k.a, s.a, q) },
            taken: placing ? null : target,
            placed: placing && p >= 1 ? target : null
          });
        });
        add(0.9, p => base(x(), { y: up(1 - p), ladder: 1, climb: true, target, seg: after() }));
        add(0.5, p => base(x(), { ladder: ease(1 - p), target, seg: after() }));
      };

      const entry = () => -off();
      const exit = () => W + off();
      if (job.src) {
        walk(entry, () => ladderX(job.src));
        visit(job.src, false);
        if (job.dst) {
          walk(() => ladderX(job.src), () => ladderX(job.dst), () => 'hand');
          visit(job.dst, true);
          walk(() => ladderX(job.dst), exit);
        } else {
          walk(() => ladderX(job.src), exit, () => 'hand');
        }
      } else {
        walk(entry, () => ladderX(job.dst), () => 'hand');
        visit(job.dst, true);
        walk(() => ladderX(job.dst), exit);
      }
      return steps;
    }

    // Egy szerelő állapota a jelenet adott pillanatában, a számlap frissítésével együtt
    function evaluate(job, time) {
      let rest = time - job.delay;
      if (rest < 0) return null;
      // végigmegy a lépéseken, közben nyilvántartja, mely darab került le vagy fel
      let elapsed = 0;
      for (const step of job.steps) {
        const end = elapsed + step.dur;
        const state = step.draw(clamp((rest - elapsed) / step.dur));
        if (state.taken) segments[state.taken.digit].delete(state.taken.seg);
        if (rest >= end) {
          const done = step.draw(1);
          if (done.placed) segments[done.placed.digit].add(done.placed.seg);
        } else {
          return state;
        }
        elapsed = end;
      }
      return null;
    }

    /* ---------- rajzolás ---------- */

    function segment(ctx, x, y, angle, color) {
      const len = L * 0.95, half = t / 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(-len / 2 + half, -half);
      ctx.lineTo(len / 2 - half, -half);
      ctx.lineTo(len / 2, 0);
      ctx.lineTo(len / 2 - half, half);
      ctx.lineTo(-len / 2 + half, half);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,.35)';
      ctx.shadowOffsetY = L * 0.04;
      ctx.shadowBlur = L * 0.06;
      ctx.fill();
      ctx.restore();
    }

    function line(ctx, x1, y1, x2, y2, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // k = 0: vízszintesen a hóna alatt, k = 1: felállítva a padlón
    function ladder(ctx, man, k) {
      const height = k > 0 ? floorY - climbY(man.target) + 0.8 * h : 0;
      const x1 = lerp(man.x - 0.62 * h, man.x, k), y1 = lerp(man.y - 0.34 * h, floorY, k);
      const x2 = lerp(man.x + 0.62 * h, man.x, k), y2 = lerp(man.y - 0.34 * h, floorY - height, k);
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len * h * 0.17, ny = (x2 - x1) / len * h * 0.17;
      const rungs = Math.max(3, Math.round(len / (h * 0.22)));
      for (let i = 1; i < rungs; i++) {
        const x = lerp(x1, x2, i / rungs), y = lerp(y1, y2, i / rungs);
        line(ctx, x - nx, y - ny, x + nx, y + ny, h * 0.045, '#e0a458');
      }
      for (const s of [-1, 1]) line(ctx, x1 + s * nx, y1 + s * ny, x2 + s * nx, y2 + s * ny, h * 0.065, '#b87333');
    }

    function worker(ctx, man, crew, carrying, clock) {
      const [helmet, suit] = crew;
      const phase = man.walk ? clock * 11 : man.climb ? clock * 9 : 0;
      const swing = Math.sin(phase);
      ctx.save();
      ctx.translate(man.x, man.y);
      ctx.scale(h * man.dir, h);
      if (man.walk) ctx.translate(0, -Math.abs(swing) * 0.03);
      // lábak és cipők
      for (const s of [-1, 1]) {
        const fx = s * 0.1 + (man.walk ? s * swing * 0.14 : 0);
        const fy = man.walk ? -Math.max(0, s * Math.cos(phase)) * 0.08
          : man.climb ? -Math.max(0, s * swing) * 0.12 : 0;
        line(ctx, s * 0.08, -0.3, fx, fy - 0.04, 0.11, suit);
        ctx.fillStyle = '#23252b';
        ctx.beginPath();
        ctx.ellipse(fx + 0.03, fy - 0.035, 0.09, 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // törzs: ing, kertésznadrág
      ctx.fillStyle = '#e8edf2';
      ctx.beginPath();
      ctx.roundRect(-0.19, -0.6, 0.38, 0.34, 0.11);
      ctx.fill();
      ctx.fillStyle = suit;
      ctx.beginPath();
      ctx.roundRect(-0.19, -0.44, 0.38, 0.2, 0.06);
      ctx.fill();
      ctx.fillRect(-0.11, -0.55, 0.22, 0.14);
      // fej
      ctx.fillStyle = '#f2bd92';
      ctx.beginPath();
      ctx.arc(0, -0.73, 0.165, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1c14';
      for (const ex of [0.02, 0.11]) {
        ctx.beginPath();
        ctx.arc(ex, -0.74, 0.022, 0, Math.PI * 2);
        ctx.fill();
      }
      line(ctx, 0.03, -0.66, 0.1, -0.665, 0.02, '#9a4a3a');
      // védősisak
      ctx.fillStyle = helmet;
      ctx.beginPath();
      ctx.arc(0, -0.79, 0.19, Math.PI, 0);
      ctx.fill();
      line(ctx, -0.21, -0.79, 0.24, -0.79, 0.05, helmet);
      // karok
      for (const s of [-1, 1]) {
        let hx = s * 0.28, hy = -0.33;
        if (carrying) { hx = s * 0.27; hy = -1.04; }
        else if (man.climb) { hx = s * 0.24; hy = -0.72 - s * swing * 0.14; }
        else if (man.walk) { hx = s * 0.2 - s * swing * 0.12; }
        line(ctx, s * 0.16, -0.53, hx, hy, 0.085, '#e8edf2');
        ctx.fillStyle = '#f2bd92';
        ctx.beginPath();
        ctx.arc(hx, hy, 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function frame(ctx, now) {
      const { shown, scene, time } = keeper.tick(now);

      ctx.drawImage(background, 0, 0, W, H);
      header(ctx, box, now, '#fff', 'rgba(255,255,255,.65)');

      // A látható darabokat a jelenet aktuális állása adja
      segments = [...shown].map(c => new Set(DIGITS[+c]));
      const men = [];
      if (scene) {
        for (const job of scene.jobs) {
          const man = evaluate(job, time);
          if (man) men.push({ man, job });
        }
      }

      for (let i = 0; i < 4; i++) {
        for (const s of 'abcdefg') {
          const p = slot({ digit: i, seg: s });
          segment(ctx, p.x, p.y, p.a, segments[i].has(s) ? COLORS[i] : 'rgba(255,255,255,.055)');
        }
      }
      ctx.fillStyle = now.getSeconds() % 2 ? 'rgba(246,241,225,.45)' : '#f6f1e1';
      for (const y of COLON.y) {
        ctx.beginPath();
        ctx.arc(left + COLON.x * L, top + y * L, t * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const { man } of men) if (man.ladder > 0) ladder(ctx, man, man.ladder);
      for (const { man, job } of men) {
        const inHand = man.seg === 'hand';
        const color = COLORS[(job.src || job.dst).digit];
        worker(ctx, man, job.crew, !!man.seg, time + job.delay * 3);
        if (man.ladder === 0) ladder(ctx, man, 0);
        if (inHand) segment(ctx, man.x, man.y - 1.08 * h, 0, color);
        else if (man.seg) segment(ctx, man.seg.x, man.seg.y, man.seg.a, color);
      }
    }

    return { resize, frame, demo: keeper.demo, busy: keeper.busy };
  }

  AniClock.register({ id: 'ladder-crew', name: 'Létrás szerelők', create });
})();
