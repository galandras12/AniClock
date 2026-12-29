/* „Mentős óra”: az úton álló vastag számok; percváltáskor kéken villogó mentőautó száguld el,
 * a számok megpördülnek, majd megálláskor a megváltozott számok átváltanak. */
(function () {
  'use strict';

  const { clamp, pad, hourText, minuteKeeper } = AniClock.digits;

  const PASS = 2.6;   // ennyi idő alatt ér át a mentő a képen (s)
  const SPIN = 2.8;   // egy szám pörgése (s)
  const FLIP = 0.7;   // átváltás a pörgés után (s)
  const TURNS = 4;    // fordulatok száma
  const DIGIT_X = [0, 1.45, 3.5, 4.95]; // a számjegyek bal széle egységben
  const ROAD_DIGITS = 0.778, ROAD_WHEELS = 0.852; // magasság a háttérfotón (0–1)

  // A mentőautó fotóján (1600 × 712) mért pontok, jobbra néző állásban
  const AMB = { w: 1600, h: 712, wheels: [[431, 620], [1378, 607]], rim: 56, front: [1085, 76], rear: [140, 52], nose: [1520, 438] };

  function load(src, done) {
    const image = new Image();
    image.onload = done;
    image.src = src;
    return image;
  }
  const ready = image => image.complete && image.naturalWidth > 0;

  // Vastag számjegyek 1 × 1,8-as rácson
  const PATHS = {
    0: 'M0.5 0C1.15 0 1.15 1.8 0.5 1.8C-0.15 1.8 -0.15 0 0.5 0Z',
    1: 'M0.14 0.38L0.64 0L0.64 1.8',
    2: 'M0.06 0.45C0.06 -0.15 0.96 -0.15 0.96 0.46C0.96 0.85 0.5 1.15 0.04 1.8L1 1.8',
    3: 'M0.07 0.22C0.35 -0.15 0.95 -0.02 0.93 0.45C0.93 0.75 0.7 0.87 0.36 0.87C0.75 0.87 1 1.02 1 1.32C1 1.85 0.3 1.98 0.03 1.58',
    4: 'M0.76 1.8L0.76 0L0 1.24L1.04 1.24',
    5: 'M0.9 0L0.16 0L0.09 0.83C0.4 0.58 1 0.68 1 1.24C1 1.86 0.32 1.96 0.04 1.6',
    6: 'M0.83 0.02C0.3 0.3 0.03 0.8 0.03 1.25C0.03 1.98 0.97 1.98 0.97 1.28C0.97 0.66 0.2 0.65 0.05 1.1',
    7: 'M0.02 0L1 0L0.36 1.8',
    8: 'M0.5 0.86C-0.07 0.86 -0.05 0 0.5 0C1.05 0 1.07 0.86 0.5 0.86C-0.14 0.86 -0.14 1.8 0.5 1.8C1.14 1.8 1.14 0.86 0.5 0.86Z',
    9: 'M0.95 0.7C0.8 1.15 0.03 1.14 0.03 0.52C0.03 -0.18 0.97 -0.18 0.97 0.55C0.97 1 0.7 1.5 0.17 1.78'
  };
  const BOX = { w: 1.5, h: 2.3, pad: 0.25 }; // egy számjegy képe egységben

  function create() {
    let W = 0, H = 0, dpr = 1;
    let view = { x: 0, y: 0, w: 1, h: 1 };     // a háttérfotó helye
    let unit = 50, baseline = 0, floor = 0;    // számméret, számok talpa, mentő kerekeinek talpa
    let amb = { w: 1, h: 1 };
    let sprites = {};
    let painted = null;
    let backdrop = null, vans = {}, flare = null, title = null; // előre megrajzolt rétegek
    let dust = [], last = 0;
    const repaint = () => { painted = null; backdrop = null; vans = {}; };
    const village = load('assets/falu.jpg', repaint);
    const ambulance = { 1: load('assets/mento-jobbra.webp', repaint), [-1]: load('assets/mento-balra.webp', repaint) };
    const keeper = minuteKeeper((from, to) => ({ from, dir: Math.random() < 0.5 ? 1 : -1, duration: PASS + SPIN + FLIP + 0.2 }));

    function resize(width, height, ctx) {
      W = width; H = height;
      dpr = ctx.getTransform().a;
      const s = Math.max(W / 2576, H / 1449);
      view = { w: 2576 * s, h: 1449 * s };
      view.x = clamp01(W / 2 - (H > W ? 0.56 : 0.5) * view.w, W - view.w);
      view.y = clamp01(H * 0.82 - ROAD_DIGITS * view.h, H - view.h);
      baseline = view.y + ROAD_DIGITS * view.h;
      floor = Math.min(H - 4, view.y + ROAD_WHEELS * view.h);
      unit = Math.max(16, Math.min(H * 0.33 / 1.8, W * 0.94 / 6.5));
      const tall = Math.min(Math.max(unit * 2.3, H * 0.2), W / (AMB.w / AMB.h));
      amb = { w: tall * AMB.w / AMB.h, h: tall };
      sprites = {};
      vans = {};
      backdrop = title = null;
      painted = null;
    }

    function layer(width, height) { // CSS-méretű réteg a vászon tényleges felbontásán
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(width * dpr));
      c.height = Math.max(1, Math.round(height * dpr));
      const g = c.getContext('2d');
      g.scale(c.width / width, c.height / height);
      return [c, g];
    }

    const clamp01 = (value, min) => Math.max(min, Math.min(0, value));

    /* ---------- vastag, térhatású számok ---------- */

    function sprite(char, side) {
      const key = char + (side ? 's' : 'f');
      if (sprites[key]) return sprites[key];
      const c = document.createElement('canvas');
      c.width = Math.ceil(BOX.w * unit * dpr);
      c.height = Math.ceil(BOX.h * unit * dpr);
      const g = c.getContext('2d');
      g.scale(unit * dpr, unit * dpr);
      g.translate((BOX.w - 1) / 2, BOX.pad);
      const path = new Path2D(PATHS[char]);
      g.lineCap = g.lineJoin = 'round';
      if (side) {
        g.strokeStyle = '#5b1414';
        g.lineWidth = 0.4;
        g.stroke(path);
      } else {
        g.strokeStyle = '#7d1d1d';
        g.lineWidth = 0.4;
        g.stroke(path);
        const face = g.createLinearGradient(0, -0.2, 0, 2);
        face.addColorStop(0, '#ffffff');
        face.addColorStop(0.55, '#f4f1e8');
        face.addColorStop(1, '#cfc8ba');
        g.strokeStyle = face;
        g.lineWidth = 0.31;
        g.stroke(path);
        g.translate(-0.035, -0.045);
        g.strokeStyle = 'rgba(255,255,255,.75)';
        g.lineWidth = 0.05;
        g.stroke(path);
      }
      sprites[key] = c;
      return c;
    }

    const centre = i => W / 2 + (DIGIT_X[i] + 0.5 - 5.95 / 2) * unit;

    // angle: függőleges tengely körüli pörgés; squash: átváltáskor az összecsukódás mértéke
    function digit(ctx, char, x, angle, squash) {
      if (char === ' ') return;
      const cos = Math.cos(angle), turn = Math.sin(angle);
      const w = BOX.w * unit, h = BOX.h * unit, foot = baseline - 0.2 * unit; // a vonal alja a talpvonalon
      const middle = foot - 0.9 * unit;
      // árnyék az aszfalton
      ctx.fillStyle = 'rgba(0,0,0,.38)';
      ctx.beginPath();
      ctx.ellipse(x + unit * 0.18, baseline + unit * 0.02, unit * (0.2 + 0.55 * Math.abs(cos)), unit * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!turn && cos === 1 && squash === 1) { // álló szám: egyszer rajzoljuk meg
        const key = char + 'r';
        const bw = (BOX.w + 0.4) * unit, bh = BOX.h * unit;
        if (!sprites[key]) {
          const [c, g] = layer(bw, bh);
          extrude(g, char, w / 2, (0.9 + BOX.pad) * unit, 1, 0, 1, 12);
          sprites[key] = c;
        }
        ctx.drawImage(sprites[key], x - w / 2, middle - (0.9 + BOX.pad) * unit, bw, bh);
        return;
      }
      extrude(ctx, char, x, middle, cos, turn, squash, 6);
    }

    function extrude(ctx, char, x, middle, cos, turn, squash, layers) {
      const w = BOX.w * unit, h = BOX.h * unit;
      for (let k = layers; k >= 0; k--) {
        const depth = k / layers;
        ctx.save();
        ctx.translate(x + depth * unit * (0.3 * turn + 0.11 * cos), middle - depth * unit * 0.09);
        ctx.scale(Math.abs(cos) < 0.15 ? (cos < 0 ? -0.15 : 0.15) : cos, squash); // élével fordulva se essen szét csíkokra
        ctx.drawImage(sprite(char, k > 0), -w / 2, -(0.9 + BOX.pad) * unit, w, h);
        ctx.restore();
      }
    }

    function colon(ctx, on) {
      const x = W / 2, foot = baseline - 0.2 * unit;
      for (const y of [foot - 1.3 * unit, foot - 0.5 * unit]) {
        for (let k = 6; k >= 0; k--) {
          ctx.fillStyle = k ? '#5b1414' : on ? '#f6f3ea' : '#c9c2b4';
          ctx.beginPath();
          ctx.arc(x + k * unit * 0.018, y - k * unit * 0.015, unit * 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    /* ---------- a mentőautó ---------- */

    function glow(ctx, x, y, r, alpha) {
      if (!flare) {
        flare = document.createElement('canvas');
        flare.width = flare.height = 128;
        const g = flare.getContext('2d');
        const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        light.addColorStop(0, 'rgba(150,200,255,1)');
        light.addColorStop(0.25, 'rgba(30,110,255,.7)');
        light.addColorStop(1, 'rgba(0,60,255,0)');
        g.fillStyle = light;
        g.fillRect(0, 0, 128, 128);
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(flare, x - r, y - r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;
    }

    function drive(ctx, t, dir, dt) {
      const travelled = t / PASS * (W + amb.w * 1.1); // az orr által megtett út
      if (travelled > W + amb.w * 1.1) return;
      const image = ambulance[dir], k = amb.w / AMB.w;
      const x = dir > 0 ? travelled - amb.w : W - travelled; // a kép bal széle
      const y = floor - amb.h + Math.sin(t * 31) * amb.h * 0.004; // rázkódás
      const at = ([px, py]) => [x + (dir > 0 ? px : AMB.w - px) * k, y + py * k];

      // árnyék
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(x + amb.w / 2, floor - amb.h * 0.015, amb.w * 0.47, amb.h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!ready(image)) return;
      if (!vans[dir]) {
        const [c, g] = layer(amb.w, amb.h);
        g.drawImage(image, 0, 0, amb.w, amb.h);
        vans[dir] = c;
      }
      ctx.globalAlpha = 0.22; // sebességelmosódás: halvány utókép
      ctx.drawImage(vans[dir], x - dir * amb.w * 0.06, y, amb.w, amb.h);
      ctx.globalAlpha = 1;
      ctx.drawImage(vans[dir], x, y, amb.w, amb.h);
      // forgó kerekek: a felni kivágása elforgatva
      for (const wheel of AMB.wheels) {
        const [cx, cy] = at(wheel), r = AMB.rim * k;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.translate(cx, cy);
        ctx.rotate(dir * travelled / (150 * k));
        const sx = dir > 0 ? wheel[0] : AMB.w - wheel[0];
        ctx.drawImage(image, sx - AMB.rim, wheel[1] - AMB.rim, AMB.rim * 2, AMB.rim * 2, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
      // kék villogók, váltakozva
      const phase = Math.floor(t * 9) % 2;
      const [fx, fy] = at(AMB.front), [rx, ry] = at(AMB.rear), [nx, ny] = at(AMB.nose);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, phase ? fx : rx, phase ? fy : ry, amb.h * 0.75, 0.95);
      glow(ctx, phase ? rx : fx, phase ? ry : fy, amb.h * 0.28, 0.45);
      glow(ctx, nx, ny, amb.h * 0.22, phase ? 0.9 : 0.25);
      glow(ctx, x + amb.w / 2, floor, amb.w * 0.55, phase ? 0.22 : 0.1); // derengés az úton
      ctx.restore();
      // felvert por
      const tail = dir > 0 ? x : x + amb.w;
      for (let i = 0; i < 2; i++) {
        dust.push({ x: tail, y: floor - Math.random() * amb.h * 0.12, v: -dir * amb.w * (0.05 + Math.random() * 0.2), life: 1 });
      }
    }

    function drawDust(ctx, dt) {
      dust = dust.filter(p => (p.life -= dt * 1.1) > 0);
      for (const p of dust) {
        p.x += p.v * dt;
        p.y -= amb.h * 0.04 * dt;
        ctx.fillStyle = `rgba(205,190,165,${p.life * 0.2})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, amb.h * 0.02 * (3 - 2 * p.life), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function header(ctx, now) {
      const size = Math.max(15, Math.min(H * 0.052, W * 0.06));
      const half = AniClock.time.settings.h24 ? '' : now.getHours() < 12 ? 'de. ' : 'du. ';
      const zone = AniClock.time.settings.zone;
      const date = now.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
      const y = Math.max(46 + size * 0.5, H * 0.09); // a felső menü alatt
      const time = `${half}${hourText(now).trim()}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const line = zone ? `${date} · ${zone.replace(/_/g, ' ')}` : date;
      const top = y - size, height = size * 2.6;
      if (!title || title.key !== time + line) {
        const [c, g] = layer(W, height);
        write(g, time, line, size, size);
        title = { key: time + line, c };
      }
      ctx.drawImage(title.c, 0, top, W, height);
    }

    function write(ctx, time, line, size, y) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.85)';
      ctx.shadowBlur = size * 0.45 * dpr;
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${size}px system-ui, sans-serif`;
      ctx.fillText(time, W / 2, y);
      ctx.font = `600 ${size * 0.55}px system-ui, sans-serif`;
      ctx.fillText(line, W / 2, y + size * 0.95, W - 16);
    }

    /* ---------- képkocka ---------- */

    function frame(ctx, now) {
      const { shown, scene, time } = keeper.tick(now);
      const clock = performance.now(), dt = Math.min(0.1, (clock - last) / 1000);
      // álló helyzetben másodpercenként egy rajzolás elég
      const still = scene || dust.length ? null : shown + Math.floor(now.getTime() / 1000);
      if (still && still === painted) return;
      painted = still;
      last = clock;

      if (ready(village)) {
        if (!backdrop) {
          const [c, g] = layer(W, H);
          g.drawImage(village, view.x, view.y, view.w, view.h);
          backdrop = c;
        }
        ctx.drawImage(backdrop, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#8f9d6a';
        ctx.fillRect(0, 0, W, H);
      }
      header(ctx, now);

      // mikor áll meg az utolsó szám
      const reach = x => (scene.dir > 0 ? x : W - x) / (W + amb.w * 1.1) * PASS;
      const settled = scene ? Math.max(...[0, 1, 2, 3].map(i => reach(centre(i)))) + SPIN : 0;
      for (let i = 0; i < 4; i++) {
        let char = shown[i], angle = 0, squash = 1;
        if (scene) {
          const p = clamp((time - reach(centre(i))) / SPIN);
          angle = scene.dir * TURNS * Math.PI * 2 * (1 - Math.pow(1 - p, 3));
          const q = clamp((time - settled) / FLIP);
          if (char !== scene.to[i] && q > 0) {
            if (q >= 0.5) char = scene.to[i];
            squash = Math.max(0.03, Math.abs(Math.cos(q * Math.PI)));
          }
        }
        digit(ctx, char, centre(i), angle, squash);
      }
      colon(ctx, !(now.getSeconds() % 2));
      if (scene) drive(ctx, time, scene.dir, dt);
      drawDust(ctx, dt);
    }

    return { resize, frame, demo: keeper.demo, busy: keeper.busy };
  }

  AniClock.register({ id: 'ambulance-clock', name: 'Mentős óra', maxDpr: 1.5, create });
})();
