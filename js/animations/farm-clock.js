/* „Mezőgazdasági óra” felülnézetben: fent a gabonamező az órát, lent a szántás a percet mutatja. */
(function () {
  'use strict';

  const { pad, lerp, clamp, ease, hourText } = AniClock.digits;

  const HARVEST = 9, PLOW = 8; // az átvonulás ideje (s)
  const PAINTS = [ // a kombájn véletlen színei: karosszéria
    '#2f8f3a', '#d0342c', '#f2b705', '#1f6fd1', '#e86a12', '#7b3fb3', '#0f9d9a', '#d6457f', '#e8e4da'
  ];

  const rand = i => { const n = Math.sin(i * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

  // Egyvonalas számjegyek 1 × 1,8-as rácson
  function digitPath(g, c) {
    const M = (x, y) => g.moveTo(x, y), L = (x, y) => g.lineTo(x, y);
    const C = (a, b, c2, d, x, y) => g.bezierCurveTo(a, b, c2, d, x, y);
    switch (c) {
      case '0': M(0.5, 0); C(1.17, 0, 1.17, 1.8, 0.5, 1.8); C(-0.17, 1.8, -0.17, 0, 0.5, 0); break;
      case '1': M(0.16, 0.38); L(0.62, 0); L(0.62, 1.8); break;
      case '2': M(0.06, 0.45); C(0.06, -0.15, 0.96, -0.15, 0.96, 0.46); C(0.96, 0.85, 0.5, 1.15, 0.04, 1.8); L(1, 1.8); break;
      case '3': M(0.07, 0.25); C(0.35, -0.17, 0.95, -0.02, 0.93, 0.45); C(0.93, 0.75, 0.7, 0.87, 0.38, 0.87);
        C(0.75, 0.87, 1, 1.02, 1, 1.32); C(1, 1.85, 0.3, 1.98, 0.03, 1.55); break;
      case '4': M(0.76, 1.8); L(0.76, 0); L(0, 1.23); L(1.04, 1.23); break;
      case '5': M(0.9, 0); L(0.16, 0); L(0.09, 0.83); C(0.4, 0.58, 1, 0.68, 1, 1.24); C(1, 1.86, 0.32, 1.96, 0.04, 1.6); break;
      case '6': M(0.83, 0.02); C(0.3, 0.3, 0.03, 0.8, 0.03, 1.25); C(0.03, 1.98, 0.97, 1.98, 0.97, 1.28);
        C(0.97, 0.66, 0.2, 0.65, 0.05, 1.1); break;
      case '7': M(0.03, 0); L(1, 0); L(0.36, 1.8); break;
      case '8': M(0.5, 0.86); C(-0.07, 0.86, -0.05, 0, 0.5, 0); C(1.05, 0, 1.07, 0.86, 0.5, 0.86);
        C(-0.14, 0.86, -0.14, 1.8, 0.5, 1.8); C(1.14, 1.8, 1.14, 0.86, 0.5, 0.86); break;
      case '9': M(0.95, 0.7); C(0.8, 1.15, 0.03, 1.14, 0.03, 0.52); C(0.03, -0.18, 0.97, -0.18, 0.97, 0.55);
        C(0.97, 1.0, 0.7, 1.5, 0.17, 1.78); break;
    }
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Illesztés nélkül ismételhető textúra: a szélen kilógó rajz a túloldalon is megjelenik
  function tile(size, scale, background, count, draw) {
    const c = canvas(size * scale, size * scale), g = c.getContext('2d');
    g.scale(scale, scale);
    g.fillStyle = background;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const x = rand(i) * size, y = rand(i + 7000) * size;
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          if (x + dx > -30 && x + dx < size + 30 && y + dy > -30 && y + dy < size + 30) draw(g, x + dx, y + dy, i);
        }
      }
    }
    return c;
  }

  function blob(g, x, y, rx, ry, angle, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  }

  function line(g, x1, y1, x2, y2, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function rect(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }

  /* ---------- textúrák: álló gabona, tarló, szántás, mélyedés ---------- */

  // u: a kalászok mérete képpontban
  function textures(u, scale) {
    const size = Math.round(u * 26), count = Math.round(size * size / (u * u) * 3.2);
    const gold = ['#e8bd4f', '#d9a93c', '#f3cf6b', '#c99730', '#edc65d'];
    const wheat = tile(size, scale, '#8f6d22', count, (g, x, y, i) => {
      const lean = -0.55 + rand(i + 11) * 0.5, len = u * (0.75 + rand(i + 3) * 0.5);
      const ex = Math.cos(lean), ey = Math.sin(lean), color = gold[i % gold.length];
      line(g, x - ex * len * 1.2 + u * 0.3, y - ey * len * 1.2 + u * 0.35, x, y, u * 0.16, 'rgba(60,40,5,.45)'); // árnyék
      for (let k = -1; k <= 1; k++) { // toklász
        line(g, x, y, x + Math.cos(lean + k * 0.28) * len * 1.25, y + Math.sin(lean + k * 0.28) * len * 1.25, u * 0.05, '#f7dc8c');
      }
      for (let k = 0; k < 4; k++) { // szemek a kalászban
        const t = (k - 1.6) * len * 0.22;
        for (const side of [-1, 1]) {
          blob(g, x + ex * t - ey * side * u * 0.11, y + ey * t + ex * side * u * 0.11, u * 0.17, u * 0.09, lean + side * 0.5, color);
        }
      }
      line(g, x - ex * len * 0.4, y - ey * len * 0.4, x + ex * len * 0.4, y + ey * len * 0.4, u * 0.05, '#fbe6a0');
    });
    // tarló: sorokban álló rövid szárak a világosabb talajon
    const stubble = tile(size, scale, '#8a6636', Math.round(count * 0.9), (g, x, y, i) => {
      const row = Math.round(y / (u * 0.9)) * u * 0.9;
      line(g, x, row, x + (rand(i + 2) - 0.5) * u * 0.5, row - u * 0.35, u * 0.13, i % 3 ? '#c9a55a' : '#e1c57c');
      blob(g, x + u * 0.2, row + u * 0.3, u * 0.1, u * 0.07, 0, 'rgba(40,25,5,.4)');
    });
    return { wheat, stubble };
  }

  function soilTexture(u, scale, deep) {
    const pitch = u * 2.1;
    const size = Math.round(pitch * 12);
    const base = deep ? '#2a170c' : '#7a5133';
    const tones = deep ? ['#1d0f07', '#35200f', '#422a18'] : ['#8d6040', '#6a4429', '#9b6d49', '#5c3a22'];
    const c = tile(size, scale, base, Math.round(size * size / (u * u) * 2.6), (g, x, y, i) => {
      const r = u * (0.12 + rand(i + 5) * rand(i + 9) * 0.45);
      blob(g, x + r * 0.35, y + r * 0.45, r, r * 0.75, rand(i) * 3, 'rgba(0,0,0,.35)');
      blob(g, x, y, r, r * 0.75, rand(i) * 3, tones[i % tones.length]);
    });
    // barázdák
    const g = c.getContext('2d');
    for (let y = 0; y < size; y += pitch) {
      const shade = g.createLinearGradient(0, y, 0, y + pitch);
      shade.addColorStop(0, 'rgba(255,215,170,.16)');
      shade.addColorStop(0.35, 'rgba(0,0,0,0)');
      shade.addColorStop(0.7, 'rgba(0,0,0,.45)');
      shade.addColorStop(0.85, 'rgba(0,0,0,.2)');
      shade.addColorStop(1, 'rgba(255,215,170,.16)');
      g.fillStyle = shade;
      g.fillRect(0, y, size, pitch);
    }
    return c;
  }

  function create() {
    let W = 0, H = 0, scale = 1, u = 8;
    let road = 0, fieldH = 0, dh = 100, unit = 55; // útszélesség, mezőmagasság, számjegymagasság
    let tex = null, soil = null, soilDeep = null;
    let shown = null;                 // { hour, minute }
    const passes = { hour: null, minute: null };
    const fields = { hour: new Map(), minute: new Map() };
    let paint = '', parts = [], last = 0;
    let still = false; // a nyugvó szántás már ki van rajzolva, nem kell újra

    function resize(width, height, ctx) {
      W = width; H = height;
      scale = ctx.getTransform().a;
      still = false;
      road = Math.max(22, H * 0.055);
      fieldH = Math.ceil((H - road) / 2);
      dh = Math.max(40, Math.min(fieldH * 0.76, W * 0.88 / 1.52));
      unit = dh / 1.8;
      u = Math.max(4.5, Math.min(13, Math.min(W, H) / 95));
      tex = textures(u, scale);
      soil = soilTexture(u, scale, false);
      soilDeep = soilTexture(u, scale, true);
      fields.hour.clear();
      fields.minute.clear();
    }

    /* ---------- egy mező a beleírt számmal ---------- */

    function fill(g, texture) {
      const p = g.createPattern(texture, 'repeat');
      g.save();
      g.scale(1 / scale, 1 / scale);
      g.fillStyle = p;
      g.fillRect(0, 0, W * scale, fieldH * scale);
      g.restore();
    }

    // A számjegyek alakja maszkként (fekete, átlátszó háttéren)
    function mask(text, weight) {
      const c = canvas(W * scale, fieldH * scale), g = c.getContext('2d');
      g.scale(scale, scale);
      const chars = [...text].filter(ch => ch !== ' ');
      const total = chars.length + (chars.length - 1) * 0.5;
      chars.forEach((ch, i) => {
        g.save();
        g.translate(W / 2 + (i * 1.5 - total / 2) * unit, (fieldH - dh) / 2);
        g.scale(unit, unit);
        g.beginPath();
        digitPath(g, ch);
        g.lineWidth = weight;
        g.lineCap = g.lineJoin = 'round';
        g.stroke();
        g.restore();
      });
      return c;
    }

    // A maszkon belüli belső árnyék (dx, dy irányból eső fény)
    function rim(shape, dx, dy, color, blur) {
      const c = canvas(shape.width, shape.height), g = c.getContext('2d');
      g.drawImage(shape, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(shape, dx * scale, dy * scale);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      const soft = canvas(c.width, c.height), s = soft.getContext('2d');
      s.shadowColor = color;
      s.shadowBlur = blur * scale;
      s.drawImage(c, 0, 0);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(shape, 0, 0);
      return soft;
    }

    function field(kind, text) {
      const cache = fields[kind];
      if (cache.has(text)) return cache.get(text);
      const c = canvas(W * scale, fieldH * scale), g = c.getContext('2d');
      g.scale(scale, scale);
      const hour = kind === 'hour';
      fill(g, hour ? tex.wheat : soil);

      const shape = mask(text, hour ? 0.29 : 0.28);
      const inside = canvas(c.width, c.height), i = inside.getContext('2d');
      i.scale(scale, scale);
      fill(i, hour ? tex.stubble : soilDeep);
      if (hour) { // a tarló sötétebb, hogy a szám messziről is olvasható legyen
        i.fillStyle = 'rgba(55,30,0,.28)';
        i.fillRect(0, 0, W, fieldH);
      }
      i.setTransform(1, 0, 0, 1, 0, 0);
      i.globalCompositeOperation = 'destination-in';
      i.drawImage(shape, 0, 0);

      g.setTransform(1, 0, 0, 1, 0, 0);
      const d = u * (hour ? 1.1 : 0.9);
      if (!hour) { // felgyűrt földperem a mélyedés körül
        const lip = mask(text, 0.36), l = lip.getContext('2d');
        l.globalCompositeOperation = 'source-in';
        l.fillStyle = 'rgba(190,140,95,.55)';
        l.fillRect(0, 0, lip.width, lip.height);
        g.drawImage(lip, 0, 0);
      }
      g.drawImage(inside, 0, 0);
      // az álló gabona (illetve a föld pereme) árnyékot vet a mélyebb részre
      g.drawImage(rim(shape, d, d, 'rgba(20,10,0,.8)', d), 0, 0);
      g.drawImage(rim(shape, -d * 0.45, -d * 0.45, hour ? 'rgba(255,240,180,.75)' : 'rgba(230,180,130,.5)', d * 0.4), 0, 0);

      if (cache.size > 2) cache.delete(cache.keys().next().value);
      cache.set(text, c);
      return c;
    }

    /* ---------- kombájn, traktor, eke (felülnézet, jobbra haladnak) ---------- */

    const shadow = g => { g.shadowColor = 'rgba(20,10,0,.55)'; g.shadowBlur = 14 * scale; g.shadowOffsetX = g.shadowOffsetY = 9 * scale; };

    function wheel(g, x, y, w, h, roll) {
      rect(g, x - w / 2, y - h / 2, w, h, h * 0.25, '#17171a');
      g.save();
      g.beginPath();
      g.rect(x - w / 2, y - h / 2, w, h);
      g.clip();
      for (let k = -1; k < 8; k++) { // nyílmintás gumi
        const px = x - w / 2 + ((k * w / 6 + roll) % (w * 1.2));
        line(g, px, y - h / 2, px + h * 0.28, y, h * 0.1, '#35363b');
        line(g, px + h * 0.28, y, px, y + h / 2, h * 0.1, '#35363b');
      }
      g.restore();
    }

    // x: a vágóasztal helye; b: a munkaszélesség
    function combine(g, x, cy, b, color, t) {
      const L = b * 0.9;
      g.save();
      g.translate(x, cy);
      shadow(g);
      rect(g, -b * 0.19, -b * 0.51, b * 0.2, b * 1.02, b * 0.03, color); // vágóasztal
      rect(g, -L * 0.93, -b * 0.19, L * 0.72, b * 0.38, b * 0.07, color); // törzs
      rect(g, -L * 0.34, -b * 0.09, L * 0.22, b * 0.18, b * 0.02, color); // ferdefelhordó
      g.shadowColor = 'transparent';
      for (const side of [-1, 1]) {
        wheel(g, -L * 0.37, side * b * 0.27, b * 0.27, b * 0.14, t * b * 0.3);
        wheel(g, -L * 0.82, side * b * 0.235, b * 0.16, b * 0.09, t * b * 0.3);
        // terelőorr a vágóasztal végén
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(-b * 0.02, side * b * 0.52);
        g.lineTo(b * 0.12, side * b * 0.5);
        g.lineTo(-b * 0.02, side * b * 0.45);
        g.fill();
      }
      // motolla: forgó lécek
      rect(g, -b * 0.06, -b * 0.47, b * 0.13, b * 0.94, b * 0.01, 'rgba(30,20,5,.35)');
      for (let k = 0; k < 4; k++) {
        const phase = (t * 1.6 + k / 4) % 1;
        const px = -b * 0.06 + (0.5 - 0.5 * Math.cos(phase * Math.PI * 2)) * b * 0.13;
        line(g, px, -b * 0.46, px, b * 0.46, b * 0.012, '#d8d8d2');
      }
      for (let k = -6; k <= 6; k++) line(g, -b * 0.07, k * b * 0.074, b * 0.075, k * b * 0.074, b * 0.007, '#9a9a94');
      // magtartály a learatott gabonával
      rect(g, -L * 0.72, -b * 0.14, L * 0.3, b * 0.28, b * 0.04, '#24262a');
      rect(g, -L * 0.7, -b * 0.12, L * 0.26, b * 0.24, b * 0.07, '#d9a93c');
      for (let i = 0; i < 60; i++) {
        blob(g, -L * 0.69 + rand(i) * L * 0.24, -b * 0.11 + rand(i + 40) * b * 0.22, b * 0.008, b * 0.005, rand(i) * 3, '#f3d375');
      }
      // fülke üveggel és jelzőfénnyel
      rect(g, -L * 0.4, -b * 0.13, L * 0.17, b * 0.26, b * 0.04, '#1c2a38');
      rect(g, -L * 0.39, -b * 0.11, L * 0.12, b * 0.22, b * 0.03, '#8fb8d8');
      rect(g, -L * 0.385, -b * 0.1, L * 0.09, b * 0.2, b * 0.03, color);
      blob(g, -L * 0.34, 0, b * 0.018, b * 0.018, 0, (t * 3) % 1 < 0.5 ? '#ffb000' : '#7a4a00');
      // ürítőcső, motorrács, szalmaszóró
      line(g, -L * 0.62, -b * 0.15, -L * 0.98, -b * 0.3, b * 0.05, color);
      line(g, -L * 0.62, -b * 0.15, -L * 0.98, -b * 0.3, b * 0.012, 'rgba(255,255,255,.5)');
      rect(g, -L * 0.9, -b * 0.12, L * 0.14, b * 0.24, b * 0.02, '#26282c');
      for (let k = 0; k < 6; k++) line(g, -L * 0.89 + k * L * 0.022, -b * 0.1, -L * 0.89 + k * L * 0.022, b * 0.1, b * 0.006, '#6b6e74');
      line(g, -L * 0.2, -b * 0.17, -L * 0.72, -b * 0.17, b * 0.012, 'rgba(255,255,255,.4)');
      g.restore();
    }

    // x: az eke helye; a traktor előtte húzza
    function tractor(g, x, cy, b, t) {
      g.save();
      g.translate(x, cy);
      // eke: ferde gerenda és ekefejek
      shadow(g);
      line(g, b * 0.12, -b * 0.05, -b * 0.1, -b * 0.47, b * 0.055, '#b8331f');
      line(g, b * 0.12, -b * 0.05, -b * 0.1, b * 0.47, b * 0.055, '#b8331f');
      line(g, b * 0.12, -b * 0.05, b * 0.12, b * 0.05, b * 0.055, '#b8331f');
      line(g, b * 0.12, b * 0.05, -b * 0.1, b * 0.47, b * 0.055, '#b8331f');
      line(g, b * 0.1, 0, b * 0.32, 0, b * 0.04, '#2b2d31'); // vonórúd
      g.shadowColor = 'transparent';
      for (let k = -4; k <= 4; k++) {
        const py = k * b * 0.108, px = lerp(b * 0.1, -b * 0.1, Math.abs(k) / 4);
        g.fillStyle = '#9ea3a8';
        g.beginPath();
        g.moveTo(px + b * 0.03, py - b * 0.008);
        g.quadraticCurveTo(px - b * 0.02, py + b * 0.015, px - b * 0.085, py + b * 0.06);
        g.quadraticCurveTo(px - b * 0.03, py - b * 0.01, px - b * 0.035, py - b * 0.035);
        g.fill();
        line(g, px + b * 0.02, py - b * 0.012, px - b * 0.04, py - b * 0.03, b * 0.012, '#5d6167');
      }
      // traktor
      g.translate(b * 0.55, 0);
      shadow(g);
      rect(g, -b * 0.17, -b * 0.1, b * 0.3, b * 0.2, b * 0.03, '#2e7d32'); // hátsó híd, padló
      rect(g, b * 0.05, -b * 0.09, b * 0.29, b * 0.18, b * 0.07, '#2e7d32'); // motorháztető
      g.shadowColor = 'transparent';
      for (const side of [-1, 1]) {
        wheel(g, -b * 0.08, side * b * 0.19, b * 0.3, b * 0.14, t * b * 0.34);
        wheel(g, b * 0.25, side * b * 0.14, b * 0.16, b * 0.085, t * b * 0.34);
        rect(g, -b * 0.17, side * b * 0.125 - b * 0.03, b * 0.18, b * 0.06, b * 0.02, '#38983d'); // sárvédő
      }
      line(g, b * 0.1, 0, b * 0.31, 0, b * 0.012, 'rgba(255,255,255,.45)');
      for (const side of [-1, 1]) blob(g, b * 0.325, side * b * 0.05, b * 0.012, b * 0.022, 0, '#fff3b0');
      rect(g, -b * 0.16, -b * 0.11, b * 0.2, b * 0.22, b * 0.04, '#1c2a38'); // fülke
      rect(g, -b * 0.145, -b * 0.095, b * 0.17, b * 0.19, b * 0.035, '#f4d03f'); // tető
      blob(g, -b * 0.06, 0, b * 0.022, b * 0.022, 0, (t * 3) % 1 < 0.5 ? '#ff8a00' : '#8a4600');
      blob(g, b * 0.09, -b * 0.055, b * 0.022, b * 0.022, 0, '#1b1b1d'); // kipufogó
      g.restore();
    }

    /* ---------- por, pelyva, füst ---------- */

    function emit(x, y, spread, color, size) {
      if (parts.length > 260) return;
      parts.push({
        x, y: y + (Math.random() - 0.5) * spread, vx: -(20 + Math.random() * 90), vy: (Math.random() - 0.5) * 60,
        r: size * (0.5 + Math.random()), life: 1, color
      });
    }

    function particles(g, dt) {
      parts = parts.filter(p => (p.life -= dt * 0.8) > 0);
      for (const p of parts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        g.globalAlpha = p.life * 0.55;
        blob(g, p.x, p.y, p.r * (2 - p.life), p.r * (2 - p.life), 0, p.color);
      }
      g.globalAlpha = 1;
    }

    /* ---------- kirajzolás ---------- */

    // A mező vízszintes csíkokban; a gabona csíkjai a széltől oldalra hajolnak.
    // cut: ettől balra már az új tábla látszik
    function blit(ctx, top, now, old, cut, t, sway) {
      const strip = sway ? Math.max(5, u * 0.9) : fieldH;
      for (let y = 0; y < fieldH; y += strip) {
        const height = Math.min(strip, fieldH - y);
        const dx = sway ? (Math.sin(t * 1.7 + y / (u * 5)) * 0.6 + Math.sin(t * 2.9 - y / (u * 2.3)) * 0.4) * u * 0.32 : 0;
        const draw = (image, from, to) => {
          if (to - from < 0.5) return;
          ctx.drawImage(image, from * scale, y * scale, (to - from) * scale, height * scale,
            from + dx - (from === 0 ? u : 0), top + y, to - from + (from === 0 ? u : 0) + (to >= W ? u : 0), height + 0.6);
        };
        if (!old) draw(now, 0, W);
        else {
          draw(now, 0, clamp(cut / W) * W);
          draw(old, clamp(cut / W) * W, W);
        }
      }
    }

    // Vándorló fénysávok: a szél hullámai a gabonán
    function gusts(ctx, t) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, fieldH);
      ctx.clip();
      ctx.transform(1, 0, -0.45, 1, 0.45 * fieldH, 0);
      const span = W + fieldH;
      for (let i = 0; i < 4; i++) {
        const wide = span * (0.1 + 0.06 * rand(i));
        const x = ((t * (W * 0.055 + 18) * (1 + 0.3 * rand(i + 4)) + i * span / 4) % (span + wide * 2)) - wide - fieldH * 0.45;
        const band = ctx.createLinearGradient(x - wide, 0, x + wide, 0);
        band.addColorStop(0, 'rgba(255,244,180,0)');
        band.addColorStop(0.45, 'rgba(255,244,180,.2)');
        band.addColorStop(0.55, 'rgba(90,60,0,.16)');
        band.addColorStop(1, 'rgba(90,60,0,0)');
        ctx.fillStyle = band;
        ctx.fillRect(x - wide, 0, wide * 2, fieldH);
      }
      ctx.restore();
    }

    function dirtRoad(ctx, now) {
      const y = fieldH, h = H - 2 * fieldH;
      ctx.fillStyle = '#b39366';
      ctx.fillRect(0, y - 1, W, h + 2);
      for (const k of [0.27, 0.73]) {
        ctx.fillStyle = 'rgba(95,68,40,.45)';
        ctx.fillRect(0, y + h * k - h * 0.1, W, h * 0.2);
      }
      for (let i = 0, n = Math.round(W / 9); i < n; i++) {
        blob(ctx, rand(i + 20) * W, y + rand(i + 90) * h, 1 + rand(i) * 2.5, 1 + rand(i) * 1.5, 0, i % 2 ? '#d3bb90' : '#7c6041');
      }
      for (const edge of [y, y + h]) { // fűszegély
        for (let i = 0, n = Math.round(W / 6); i < n; i++) {
          const x = i * 6 + rand(i + edge) * 5;
          blob(ctx, x, edge + (rand(i + 3) - 0.5) * 4, 3 + rand(i + 8) * 3, 2 + rand(i + 5) * 2, 0, i % 3 ? '#5f7d2c' : '#7a9a38');
        }
      }
      const size = Math.max(11, Math.min(h * 0.55, W * 0.038));
      const half = AniClock.time.settings.h24 ? '' : now.getHours() < 12 ? 'de. ' : 'du. ';
      const date = now.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
      ctx.font = `700 ${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = size * 0.4 * scale;
      ctx.fillStyle = '#fff6dc';
      ctx.fillText(`${date}  ·  ${half}${hourText(now).trim()}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`, W / 2, y + h / 2, W - 12);
      ctx.shadowColor = 'transparent';
    }

    function start(kind, from, to, ms) {
      passes[kind] = { from, to, start: ms };
      if (kind === 'hour') {
        const others = PAINTS.filter(c => c !== paint);
        paint = others[Math.floor(Math.random() * others.length)];
      }
    }

    function frame(ctx, now) {
      const ms = performance.now();
      if (ms - last < 30) return;
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      const actual = { hour: hourText(now), minute: pad(now.getMinutes()) };
      if (!shown) shown = Object.assign({}, actual);
      for (const kind of ['hour', 'minute']) {
        const pass = passes[kind];
        if (pass && (ms - pass.start) / 1000 >= (kind === 'hour' ? HARVEST : PLOW)) {
          shown[kind] = pass.to;
          passes[kind] = null;
        }
        if (!passes[kind] && actual[kind] !== shown[kind]) start(kind, shown[kind], actual[kind], ms);
      }

      const b = dh * 1.14; // a gépek munkaszélessége
      const length = { hour: b * 1.05, minute: b * 0.95 };
      for (const [kind, top] of [['hour', 0], ['minute', H - fieldH]]) {
        const pass = passes[kind], sway = kind === 'hour';
        if (!pass) {
          if (!sway && still && !parts.length) continue;
          blit(ctx, top, field(kind, shown[kind]), null, 0, ms / 1000, sway);
          if (!sway) still = !parts.length;
          continue;
        }
        if (!sway) still = false;
        const t = (ms - pass.start) / 1000, p = t / (sway ? HARVEST : PLOW);
        const x = lerp(-0.2 * b, W + length[kind], ease(clamp(p)) * 0.4 + clamp(p) * 0.6);
        pass.x = x;
        // a gép mögött (x-től balra) már az új szám marad
        blit(ctx, top, field(kind, pass.to), field(kind, pass.from), x - (sway ? b * 0.12 : b * 0.06), ms / 1000, sway);
      }
      gusts(ctx, ms / 1000);
      dirtRoad(ctx, now);

      if (passes.hour) {
        const x = passes.hour.x, cy = fieldH / 2, t = (ms - passes.hour.start) / 1000;
        emit(x - b * 0.93, cy, b * 0.2, '#e8c877', u * 0.5);
        emit(x - b * 0.93, cy, b * 0.3, '#c8a15a', u * 0.8);
        particles(ctx, 0);
        combine(ctx, x, cy, b, paint, t);
      }
      if (passes.minute) {
        const x = passes.minute.x, cy = H - fieldH / 2, t = (ms - passes.minute.start) / 1000;
        for (let i = 0; i < 2; i++) emit(x - b * 0.12, cy, b * 0.9, '#a57a52', u * 0.6);
        if (Math.random() < 0.5) emit(x + b * 0.62, cy - b * 0.055, 2, '#6f6a66', u * 0.5);
        tractor(ctx, x, cy, b * 0.98, t);
      }
      particles(ctx, dt);
    }

    return {
      resize, frame,
      demo(now) {
        if (passes.hour || passes.minute) return;
        const ms = performance.now(), before = new Date(now.getTime() - 3660000);
        start('hour', hourText(before), hourText(now), ms);
        start('minute', pad(before.getMinutes()), pad(now.getMinutes()), ms);
        shown = { hour: passes.hour.from, minute: passes.minute.from };
      },
      busy: () => passes.hour !== null || passes.minute !== null
    };
  }

  AniClock.register({ id: 'farm-clock', name: 'Mezőgazdasági óra', maxDpr: 1.25, create });
})();
